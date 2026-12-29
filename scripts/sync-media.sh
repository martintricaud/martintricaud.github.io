#!/bin/sh
# Removes the location data from the media files of the Obsidian vault, then uploads them to the
# R2 bucket "media", which is served at https://media.martintricaud.com.
set -eu

root=$(cd "$(dirname "$0")/.." && pwd)

# The media files are in media/publish/ inside the folder named by PROJECTS_DIR in .env.
# The value is everything after "=", so a path with spaces needs no quotes. Double quotes around it are removed.
projects_dir=$(sed -n 's/^PROJECTS_DIR=//p' "$root/.env" 2>/dev/null | sed 's/^"\(.*\)"$/\1/' | tail -n 1)
if [ -z "$projects_dir" ]; then
  echo "PROJECTS_DIR is not set in $root/.env" >&2
  exit 1
fi

publish="$projects_dir/media/publish"
if [ ! -d "$publish" ]; then
  echo "The media folder does not exist: $publish" >&2
  exit 1
fi

for tool in exiftool rclone; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    echo "$tool is not installed. Install it with: brew install $tool" >&2
    exit 1
  fi
done

# Deletes the location data, in place:
# - tags whose name starts with GPS: the GPS block of photos and the location of the video file;
# - tags whose name starts with Location: place names, and the location of some videos;
# - the metadata of the video track, where iPhone videos store a second copy of the location.
# Files without such data are left untouched. -overwrite_original_in_place keeps the file's
# Finder comment (Get Info > Comments), which a plain -overwrite_original deletes.
exiftool -q -q -r -overwrite_original_in_place '-gps*=' '-location*=' '-VideoKeys:all=' "$publish"

# Uploads new and changed files. A file deleted from publish/ stays in the bucket.
rclone copy "$publish" r2:media --exclude '.*' --progress
