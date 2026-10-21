/**
 * Fix Gradle compatibility issues for Gradle 8.14.3
 * Replaces outdated Gradle DSL syntax with modern equivalents
 */

const fs = require("fs");
const path = require("path");

// Fix expo-image-manipulator classifier syntax
const buildGradlePath = path.join(
  __dirname,
  "../node_modules/expo-image-manipulator/android/build.gradle",
);

if (fs.existsSync(buildGradlePath)) {
  let content = fs.readFileSync(buildGradlePath, "utf8");

  // Replace old classifier syntax with new archiveClassifier
  const oldPattern =
    /task\s+androidSourcesJar\s*\(\s*type:\s*Jar\s*\)\s*\{[\s\S]*?classifier\s*=\s*['"]sources['"]/;
  const newContent = content.replace(
    oldPattern,
    `task androidSourcesJar(type: Jar) {
  archiveClassifier.set('sources')`,
  );

  if (newContent !== content) {
    fs.writeFileSync(buildGradlePath, newContent, "utf8");
    console.log("✓ Fixed Gradle compatibility: androidSourcesJar classifier");
  } else {
    console.log("✓ No Gradle compatibility fixes needed");
  }
  // Add compileSdk to expo-image-manipulator if missing
  const buildGradleContent = fs.readFileSync(buildGradlePath, "utf8");
  if (!buildGradleContent.includes("compileSdk")) {
    let fixed = buildGradleContent.replace(
      /android\s*\{/,
      `android {
  compileSdkVersion 36`,
    );

    fs.writeFileSync(buildGradlePath, fixed, "utf8");
    console.log("✓ Added compileSdk to expo-image-manipulator");
  }
} else {
  console.warn("⚠ expo-image-manipulator build.gradle not found, skipping fix");
}

console.log("✓ All Gradle compatibility fixes applied");
