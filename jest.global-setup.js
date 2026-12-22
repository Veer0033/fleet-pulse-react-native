// Runs once before the test workers start. Pins the time zone so tests that render clock times
// give the same text on every machine (a developer laptop, a CI runner in UTC).
module.exports = async function globalSetup() {
  process.env.TZ = 'UTC';
};
