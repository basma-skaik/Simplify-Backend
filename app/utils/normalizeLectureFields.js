// function parseResourceArray(arr) {
//   if (!Array.isArray(arr) || arr.length === 0) return [];

//   try {
//     const raw = arr[0];
//     const cleaned = raw
//       .replace(/^\[/, "")
//       .replace(/\]$/, "")
//       .split(",")
//       .map((item) => item.trim().replace(/^"|"$/g, ""));
//     return cleaned.filter(Boolean);
//   } catch (e) {
//     console.error("Error parsing array:", arr);
//     return [];
//   }
// }

// function normalizeLecture(lecture, req, normalizePath) {
//   return {
//     ...lecture,
//     coverImg: normalizePath(req, lecture.coverImg),
//     slide: normalizePath(req, lecture.slide),
//     usmle: normalizePath(req, lecture.usmle),
//     videos: parseResourceArray(lecture.videos),
//     resources: parseResourceArray(lecture.resources),
//   };
// }

// module.exports = { normalizeLecture };
