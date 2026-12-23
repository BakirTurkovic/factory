from __future__ import annotations

import argparse
import json
import os
import re
from pathlib import Path

SCOPES = ["https://www.googleapis.com/auth/youtube.upload"]
ROOT = Path(__file__).resolve().parent.parent
CLIENT_SECRET = ROOT / "client_secret.json"
TOKEN_FILE = ROOT / "token.json"
VIDEO_FILE = ROOT / "output" / "reel.mp4"
SCRIPT_FILE = ROOT / "temp" / "script.json"
SHORTS_SUFFIX = " #Shorts"
TITLE_MAX_LENGTH = 69
DEFAULT_PRIVACY = "public"

_HASHTAG_STOP_WORDS = {
    "a", "an", "and", "at", "by", "for", "from", "in", "of", "on", "the", "to",
}
_TAG_STOP_WORDS = _HASHTAG_STOP_WORDS | {"with", "their", "this", "that", "were"}


def _topic_text(data: dict[str, object]) -> str:
    topic = data.get("topic")
    if isinstance(topic, dict):
        value = topic.get("title")
    else:
        value = topic
    return value.strip() if isinstance(value, str) else ""


def _scene_headlines(data: dict[str, object]) -> list[str]:
    scenes = data.get("sceneMetadata", data.get("scenes", []))
    if not isinstance(scenes, list):
        return []
    return [
        headline.strip()
        for scene in scenes
        if isinstance(scene, dict)
        and isinstance((headline := scene.get("headline")), str)
        and headline.strip()
    ]


def _narration_sentences(data: dict[str, object]) -> list[str]:
    narration = data.get("narration", [])
    if not isinstance(narration, list):
        return []
    sentences: list[str] = []
    for item in narration:
        value = item.get("sentence") if isinstance(item, dict) else item
        if isinstance(value, str) and value.strip():
            sentences.append(value.strip())
    return sentences


def _topic_hashtag(text: str) -> str:
    words = [
        word
        for word in re.findall(r"[A-Za-z0-9]+", text)
        if word.casefold() not in _HASHTAG_STOP_WORDS and not word.isdigit()
    ]
    if not words:
        return ""
    return "#" + "".join(word[:1].upper() + word[1:] for word in words[-3:])


def _category_keyword(text: str) -> str:
    context = text.casefold()
    if any(word in context for word in ("currency", "dollar", "yen", "finance", "econom")):
        return "Economics"
    if any(word in context for word in ("technology", "artificial intelligence", "science", "startup")):
        return "Technology"
    if any(word in context for word in ("geopolit", "nation", "treaty", "diplom", "war")):
        return "Geopolitics"
    if any(word in context for word in ("business", "company", "corporate", "market")):
        return "Business"
    if re.search(r"\b(?:18|19|20)\d{2}\b", context) or any(
        word in context for word in ("history", "historical", "campaign", "empire")
    ):
        return "History"
    return "Documentary"


def _derived_hashtags(
    topic: str,
    headlines: list[str],
    narration: list[str],
) -> list[str]:
    context = " ".join([topic, *headlines, *narration[:1]])
    candidates = [
        _topic_hashtag(topic),
        _topic_hashtag(headlines[0]) if headlines else "",
        _topic_hashtag(narration[0]) if narration and not topic and not headlines else "",
        f"#{_category_keyword(context)}",
        "#Documentary",
        "#Shorts",
    ]
    hashtags: list[str] = []
    seen: set[str] = set()
    for hashtag in candidates:
        normalized = hashtag.casefold()
        if hashtag and normalized not in seen:
            hashtags.append(hashtag)
            seen.add(normalized)
    if "#shorts" not in seen:
        hashtags.append("#Shorts")
    return hashtags[:4] + (["#Shorts"] if "#shorts" not in {
        hashtag.casefold() for hashtag in hashtags[:4]
    } else [])


def _derived_tags(
    topic: str,
    headlines: list[str],
    narration: list[str],
) -> list[str]:
    if not topic and not headlines and not narration:
        raise ValueError("script needs a topic or scene headline to derive YouTube tags")

    context = " ".join([topic, *headlines, *narration[:1]])
    words = [
        word
        for word in re.findall(r"[A-Za-z0-9][A-Za-z0-9'-]*", context)
        if word.casefold() not in _TAG_STOP_WORDS and len(word) > 2
    ]
    candidates = [
        topic,
        *headlines[:4],
        *words,
        _category_keyword(context),
        f"{topic or (headlines or narration)[0]} documentary",
        f"{topic or (headlines or narration)[0]} explained",
        "documentary shorts",
    ]
    tags: list[str] = []
    seen: set[str] = set()
    for candidate in candidates:
        tag = candidate.strip()
        normalized = tag.casefold()
        if tag and normalized not in seen:
            tags.append(tag)
            seen.add(normalized)
        if len(tags) == 10:
            break
    return tags


def _short_title(value: str) -> str:
    title = re.sub(r"\s*#shorts\s*$", "", value.strip(), flags=re.IGNORECASE)
    title = re.sub(r"\s+", " ", title).rstrip(" .:—-")
    max_base_length = TITLE_MAX_LENGTH - len(SHORTS_SUFFIX)
    if len(title) > max_base_length:
        shortened = title[:max_base_length].rsplit(" ", 1)[0].rstrip(" .:—-")
        title = shortened or title[:max_base_length].rstrip(" .:—-")
    if not title:
        raise ValueError("could not derive a non-empty YouTube Shorts title")
    return f"{title}{SHORTS_SUFFIX}"


def _fallback_title(
    topic: str,
    headlines: list[str],
    narration: list[str],
) -> str:
    if topic and headlines:
        source = f"{topic}: {headlines[0]}"
    elif topic:
        source = topic
    elif headlines:
        source = headlines[0]
    elif narration:
        source = narration[0]
    else:
        raise ValueError(
            "script needs a topic, scene headline, or narration to derive a title"
        )
    return _short_title(source)


def _complete_sentence(value: str) -> str:
    sentence = value.strip()
    if sentence[-1] not in ".!?":
        sentence += "."
    return sentence


def _fallback_description(
    topic: str,
    headlines: list[str],
    narration: list[str],
) -> str:
    if len(narration) >= 2:
        story, takeaway = narration[0], narration[-1]
    elif narration:
        story = narration[0]
        focus = headlines[0] if headlines else topic or "the narration"
        takeaway = f"The key takeaway is captured by {focus.lower()}."
    else:
        focus = headlines[0] if headlines else topic
        story = f"This documentary follows the story of {focus}."
        takeaway = "It traces the decisions and consequences that shaped the story."

    hashtags = _derived_hashtags(topic, headlines, narration)
    return (
        f"{_complete_sentence(story)} {_complete_sentence(takeaway)}\n\n"
        f"{' '.join(hashtags)}"
    )


def load_metadata(script_path: Path | None = None) -> tuple[str, str, list[str]]:
    source = script_path or SCRIPT_FILE
    if not source.exists():
        raise FileNotFoundError(f"Missing script JSON: {source}")
    data = json.loads(source.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError(f"{source} must contain a JSON object")

    topic = _topic_text(data)
    headlines = _scene_headlines(data)
    narration = _narration_sentences(data)

    raw_title = data.get("title")
    title = (
        _short_title(raw_title)
        if isinstance(raw_title, str) and raw_title.strip()
        else _fallback_title(topic, headlines, narration)
    )

    raw_description = data.get("description")
    description = (
        raw_description.strip()
        if isinstance(raw_description, str) and raw_description.strip()
        else _fallback_description(topic, headlines, narration)
    )
    if "#shorts" not in description.casefold():
        description = (
            f"{description.rstrip()}\n\n"
            f"{' '.join(_derived_hashtags(topic, headlines, narration))}"
        )

    raw_tags = data.get("tags")
    if raw_tags is None or raw_tags == []:
        tags = _derived_tags(topic, headlines, narration)
    elif (
        isinstance(raw_tags, list)
        and 5 <= len(raw_tags) <= 10
        and all(isinstance(tag, str) and tag.strip() for tag in raw_tags)
    ):
        tags = [tag.strip() for tag in raw_tags]
    else:
        raise ValueError("script tags must be a list of 5-10 non-empty strings")

    return title, description, tags


def get_youtube_service():
    from google_auth_oauthlib.flow import InstalledAppFlow
    from google.auth.transport.requests import Request
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build

    creds = None
    if TOKEN_FILE.exists():
        creds = Credentials.from_authorized_user_file(str(TOKEN_FILE), SCOPES)
    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            creds.refresh(Request())
        else:
            flow = InstalledAppFlow.from_client_secrets_file(str(CLIENT_SECRET), SCOPES)
            creds = flow.run_local_server(port=0)
        TOKEN_FILE.write_text(creds.to_json(), encoding="utf-8")
    return build("youtube", "v3", credentials=creds)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--privacy",
        default=os.getenv("YOUTUBE_PRIVACY", DEFAULT_PRIVACY),
        choices=["private", "unlisted", "public"],
    )
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument(
        "--approved",
        action="store_true",
        help="confirm a human approved this upload",
    )
    args = parser.parse_args()

    title, description, tags = load_metadata()
    print(f"Video: {VIDEO_FILE}")
    print(f"Title: {title}")
    print(f"Description: {description}")
    print(f"Tags: {', '.join(tags)}")
    print(f"Privacy: {args.privacy}")
    if args.dry_run:
        print("DRY RUN OK — nothing uploaded.")
        return 0
    if not args.approved:
        parser.error("upload requires explicit human approval via --approved")
    if not CLIENT_SECRET.exists():
        raise FileNotFoundError(f"Missing {CLIENT_SECRET}")
    if not VIDEO_FILE.exists():
        raise FileNotFoundError(f"Missing {VIDEO_FILE}")

    from googleapiclient.http import MediaFileUpload

    youtube = get_youtube_service()
    body = {
        "snippet": {
            "title": title,
            "description": description,
            "tags": tags,
            "categoryId": "27",
        },
        "status": {
            "privacyStatus": args.privacy,
            "selfDeclaredMadeForKids": False,
            "containsSyntheticMedia": True,
        },
    }
    media = MediaFileUpload(str(VIDEO_FILE), chunksize=-1, resumable=True)
    request = youtube.videos().insert(
        part="snippet,status",
        body=body,
        media_body=media,
    )
    response = None
    while response is None:
        status, response = request.next_chunk()
        if status:
            print(f"Upload progress: {int(status.progress() * 100)}%")
    video_id = response["id"]
    print(f"Uploaded! Video ID: {video_id}")
    print(f"URL: https://youtube.com/shorts/{video_id}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
