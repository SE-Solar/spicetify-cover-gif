# Cover GIF

A Spicetify extension that puts any GIF or looping video on the now-playing cover art.

![Preview](preview.png)

## Features

- Use a link (GIF, WebP, PNG, WebM, MP4) or pick a file from your PC.
- A copy is saved inside Spotify, so it still shows when you're offline or if the link stops working.
- Plays in time with the song. It speeds up for fast songs and slows down for slow ones, and pauses when the music pauses.
- Crop editor: drag to move, slide or scroll to zoom, or fill the whole cover.
- Optional: spin it like a record, or keep the real album art dimmed behind it.
- Works with Cat Jam Synced. If you use the Cat Jam video, both cats stay in step.

## Usage

Open your profile menu (top right) and choose **Cover GIF**.

**Beats in one loop** sets how many beats of the song one loop of your GIF lasts. If it moves too fast, raise it. If it's too slow, lower it.

Nothing changes until you pick a GIF.

## Install

From the Spicetify Marketplace: search for **Cover GIF** in the Extensions tab.

Manually: put `coverGif.js` in your Spicetify `Extensions` folder (`%appdata%\spicetify\Extensions` on Windows, `~/.config/spicetify/Extensions` on Linux and macOS), then run:

```
spicetify config extensions coverGif.js
spicetify apply
```

## Notes

- Big GIFs are scaled down and long ones are cut to fit in memory, so a huge file can't slow your PC down.
- Saved files over 60 MB are refused.
- The cover is found through Spotify's own player widget, so it works with most themes. A theme that removes that widget will hide the GIF too.

## License

MIT
