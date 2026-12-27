# Local room music

Room music plays through Chunked's native audio controls in personal and shared rooms. It loops, supports volume and mute, and can play alongside ambient sounds. Listening remains a personal preference in shared rooms.

Install audio you own or have permission to distribute in `server/resources/focus-music/`. Supported formats are MP3, Ogg and WAV. Use lowercase filenames with hyphens, for example `warm-lofi.mp3`. The filename becomes the displayed track title. Refresh the room after adding files.

The authenticated `/api/focus-sounds` catalog discovers installed tracks. `/api/focus-music/{filename}` serves the audio with byte range support. Missing, empty, unsupported and symbolic-link files are excluded. No music provider account or API key is needed.

No lo-fi recording is bundled yet. An original 90-second recording was generated, but its download failed; installation requires the actual audio file. The catalog only shows files that are present, so it does not offer an unavailable track.
