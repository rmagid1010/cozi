// Which pictures the swipe test uses, per topic.
//
//   null    -> the built-in line drawings (scenes.js)
//   'webp'  -> image files in this folder, named <topic>-<level>.webp
//              e.g. cleanliness-1.webp ... cleanliness-8.webp
//   'png' / 'jpg' also work.
//
// Switch one topic at a time once all 8 of its images are here.
// Prompts and specs for every image: docs/scene-images.md
export const SCENE_FILES = {
  cleanliness: 'webp',
  guests: 'webp',
  noise: 'webp',
  space: 'webp'
};

// Bump this when you replace images, so browsers fetch the new files.
export const SCENE_IMAGE_VERSION = 1;
