# Background music

Drop licensed `.mp3` or `.wav` tracks directly into this folder. The pipeline
sorts the available filenames and selects one deterministically from the video
topic, so the same topic keeps the same track while different topics rotate
through the available set.

`fallback-pulse.wav` is an original, loopable synth pulse used when no other
tracks are present. Remotion loops the selected track, fades it in over
0.5 seconds and out over 1.5 seconds, and lowers its volume in response to the
voiceover energy.
