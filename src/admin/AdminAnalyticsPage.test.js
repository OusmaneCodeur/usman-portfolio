import { createAccessAttemptSeries, rangeFor } from "./AdminAnalyticsPage";

describe("analytics date ranges", () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2024-06-15T12:34:56.789Z"));
  });

  describe("admin access attempt series", () => {
    test("combines daily rows into the selected chart buckets and fills empty days with zero", () => {
      const buckets = [
        { key: "2024-06-14", timestamp: Date.UTC(2024, 5, 14), labelDate: "2024-06-14T00:00:00Z" },
        { key: "2024-06-15", timestamp: Date.UTC(2024, 5, 15), labelDate: "2024-06-15T00:00:00Z" },
        { key: "2024-06-16", timestamp: Date.UTC(2024, 5, 16), labelDate: "2024-06-16T00:00:00Z" },
      ];

      expect(createAccessAttemptSeries([
        { day: "2024-06-14", attempts: 2 },
        { day: "2024-06-14", attempts: 3 },
        { day: "2024-06-16", attempts: 1 },
      ], buckets, false)).toEqual([
        { ...buckets[0], attempts: 5 },
        { ...buckets[1], attempts: 0 },
        { ...buckets[2], attempts: 1 },
      ]);
    });

    test("combines daily rows by Dakar calendar month for long selected periods", () => {
      const buckets = [
        { key: "2024-05", timestamp: Date.UTC(2024, 4, 1), labelDate: "2024-05-01T00:00:00Z" },
        { key: "2024-06", timestamp: Date.UTC(2024, 5, 1), labelDate: "2024-06-01T00:00:00Z" },
      ];

      expect(createAccessAttemptSeries([
        { day: "2024-05-03", attempts: 2 },
        { day: "2024-05-22", attempts: 4 },
        { day: "2024-06-01", attempts: 1 },
      ], buckets, true)).toEqual([
        { ...buckets[0], attempts: 6 },
        { ...buckets[1], attempts: 1 },
      ]);
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test.each([
    ["today", "2024-06-15T00:00:00.000Z"],
    ["7d", "2024-06-09T00:00:00.000Z"],
    ["30d", "2024-05-17T00:00:00.000Z"],
  ])("%s begins at the correct Dakar date boundary and ends now", (period, startAt) => {
    const [start, end] = rangeFor(period);

    expect(start.toISOString()).toBe(startAt);
    expect(end.toISOString()).toBe("2024-06-15T12:34:56.789Z");
  });
});
