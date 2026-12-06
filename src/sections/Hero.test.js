import { getHeroGreeting } from "./Hero";

test.each([
  [4, "Bonsoir, je suis"],
  [5, "Bonjour, je suis"],
  [17, "Bonjour, je suis"],
  [18, "Bonsoir, je suis"],
  [23, "Bonsoir, je suis"],
])("returns the right greeting at local hour %i", (hour, expected) => {
  expect(getHeroGreeting(hour)).toBe(expected);
});
