# Answers to the Focus Room questions

## Uploaded background files
Personal room-page backgrounds/audio use your browser's IndexedDB, scoped to your signed-in user. They remain on that browser/device, are not automatically uploaded or shared, and may be removed if browser site storage is cleared. An upload here is different from a private camera-effect image: camera images are validated and stored on Laravel's private disk, served only to their owner, then applied to outgoing video. Other people see the processed camera frames, not access to your original image file.

## Photo, video, and YouTube links
Direct public HTTPS image files can be page backgrounds. Direct MP4/WebM videos can also play as page backgrounds when the browser and source server support them. A normal website page containing a picture/video is not a direct file URL. A provider may block embedding, cross-origin use, or hotlinking; show an error rather than reporting success. YouTube becomes a Watch tool with its own player/queue, independently of the page background.

## Pagination or scrolling for tasks?
Use a bounded scrolling task list for a small active room list, with a separate bounded checklist so long subtasks do not stretch the room. Server pagination is appropriate for a large historical list. Avoid two different navigation systems controlling the same small set of current tasks. Keep the room's primary controls outside list scrolling.

## Task form: modal or side panel?
A side panel suits editing a task while keeping the room visible. Preserve a local draft while typing. On closing a changed form, offer Keep editing, Keep draft, or Discard. Refresh should restore saved draft data, not imply that a task has already been created.

## Themes before and after login
Keep the public landing/auth experience in the default brand theme for first-time visitors. The signed-in app and its loading/exit snapshots should use the selected theme. Do not flash default mascot colors while closing a themed panel. This is tracked as a general-site issue rather than a Focus Room test result.

## Testing unavailable camera services
For an isolated local test, stop the development launcher with Ctrl+C, then run `.\chunked dev:basic` from the project root. Stop any separately started media process using `.\chunked media:stop`. Camera-room creation/joining must show unavailable state; a no-camera room should remain usable. Restart normal services afterwards with `.\chunked dev`. Do not stop production services or someone else's test session. This remains an unchecked manual test in Notion.

## Built-in music and sound cues
Existing user-provided project audio can be reused. Short original notification/timer sounds can be created without a paid API. Commercial Studio Ghibli recordings cannot be fetched and copied into the project. To use one as an uploaded asset, provide an authorized file; otherwise retain its authorized provider player or choose original/licensed built-in audio. No protected recording will be downloaded by these fixes.

## Future decoration purchases
Treat personal camera decorations as a future store with item ownership, separate from subscription entitlements. This note does not implement purchases or charge a payment method.
