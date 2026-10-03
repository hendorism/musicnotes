import os
import json

TONAME = r'\\.\pipe\ToSrvPipe'
FROMNAME = r'\\.\pipe\FromSrvPipe'

tofile = open(TONAME, 'w')
fromfile = open(FROMNAME, 'rt')

def command(cmd):
    print(">", cmd)
    tofile.write(cmd + '\n')
    tofile.flush()

    response = ""
    while True:
        line = fromfile.readline()
        if line == '\n':
            break
        response += line
    return response.strip()

# Ask Audacity what clips exist
raw = command("GetInfo: Type=Clips Format=JSON")

print("Audacity returned:")
print(raw)

clips = json.loads(raw)

# Sort them from left to right
clips.sort(key=lambda c: (c.get("track", 0), c["start"]))

print(f"Found {len(clips)} clips")

for number, clip in enumerate(clips, start=1):
    track = clip.get("track", 0)
    start = clip["start"]
    end = clip["end"]

    print(
        f"Normalizing clip {number}/{len(clips)} "
        f"track={track} start={start} end={end}"
    )

    # Select only this track
    command(
        f"SelectTracks: Track={track} TrackCount=1 Mode=Set"
    )

    # Select exactly this clip
    command(
        f"SelectTime: Start={start} End={end} RelativeTo=ProjectStart"
    )

    # Independently normalize THIS clip
    command(
        "Normalize: PeakLevel=-1 "
        "ApplyGain=True "
        "RemoveDcOffset=True "
        "StereoIndependent=False"
    )

print("DONE")