# Bubu — A New Year Surprise

A static, mobile-first romantic New Year website. No backend, no accounts, no build step.

## Files

```
bubu-new-year/
├── index.html      ← ALL your personal content lives here (see the CONTENT block)
├── style.css       ← visual design (no need to edit)
├── script.js       ← behaviour: screens, audio sync, countdown, fireworks (no need to edit)
├── assets/
│   ├── background-music.mp3   ← you add this
│   ├── my-voice.mp3           ← you add this
│   ├── dedicated-song.mp3     ← you add this
│   └── images/                ← optional: favicon.png, share-image.jpg
├── README.md
└── assets-guide.txt
```

## Replacing your content

1. Open `index.html` in a plain text editor (Notepad works).
2. Find the block between `CONTENT: EDIT ONLY THIS BLOCK` and `END OF CONTENT BLOCK`.
3. Put your three audio files into the `assets` folder, using the exact names in the config, or change the names in the config to match.
4. Replace the `REPLACE:` text in `voiceTranscript`, `songLyrics` and `letter.paragraphs`.
5. Set each `start` (voice) and `time` (lyrics) to the second in the recording where that line begins. Example: a line sung at 1 minute 12 seconds is `time: 72`.
6. For the final message, search `index.html` for `final-3`.

Keep the quotation marks and commas exactly as they are in the examples. Lyrics are text only, so paste them exactly as you wrote them.

## Testing locally

Double-click `index.html`, or drag the folder into a browser. Audio files only play once they are in `assets` with the right names.

## Deploying (free)

**Netlify (easiest):** go to app.netlify.com/drop and drag the whole `bubu-new-year` folder onto the page. You get an `https://…netlify.app` link.

**Vercel:** create a project from the folder (or upload it) and deploy. No build settings are needed.

**GitHub Pages:** create a repository, upload the files, then in Settings → Pages choose "Deploy from a branch" → main → root.

Share the HTTPS link on WhatsApp. Once deployed, update `og:image` in `index.html` to the full https address of your share image so the link preview shows it.

## Notes

- Audio never starts before she taps "Open Your Surprise", which is required by Android Chrome.
- The background music is automatically lowered during your voice message and stopped when your song starts.
- The countdown always targets the next 1 January at local midnight, so the page stays correct after New Year.
