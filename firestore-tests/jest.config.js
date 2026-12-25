/**
 * The Firestore security rules, against the Firebase Emulator Suite. Run with `npm run test:rules`,
 * which starts the emulator, runs these, and stops it. Nothing reaches a real project.
 */
module.exports = {
  rootDir: __dirname,
  testEnvironment: 'node',
  testMatch: ['<rootDir>/*.spec.js'],
  transform: {},
  testTimeout: 30000,
};
