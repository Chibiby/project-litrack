import { describe, expect, it } from "vitest";
import {
  activeByDistrict,
  rateDistrictAdmins,
  topAdminsWithOthers,
  districtAdminRating,
  districtGroup,
  isSchoolActive,
  parseActivityRange,
  type SchoolActivityRow,
} from "@/lib/admin/school-activity-shape";

const row = (over: Partial<SchoolActivityRow>): SchoolActivityRow => ({
  schoolId: "s",
  district: "Alabel",
  accounts: 10,
  signedIn: { "7d": 5, "30d": 5, sy: 5 },
  learners: 100,
  incomplete: 50,
  ...over,
});

describe("parseActivityRange", () => {
  it("defaults to the last 30 days", () => {
    expect(parseActivityRange(undefined)).toBe("30d");
    expect(parseActivityRange("bogus")).toBe("30d");
    expect(parseActivityRange("7d")).toBe("7d");
    expect(parseActivityRange("sy")).toBe("sy");
  });
});

describe("isSchoolActive", () => {
  it("needs half the accounts signed in and half the learners complete", () => {
    expect(isSchoolActive(row({}), "30d")).toBe(true);
    expect(isSchoolActive(row({ signedIn: { "7d": 4, "30d": 4, sy: 4 } }), "30d")).toBe(false);
    expect(isSchoolActive(row({ incomplete: 51 }), "30d")).toBe(false);
  });

  it("reads the sign-ins of the chosen range", () => {
    const r = row({ signedIn: { "7d": 1, "30d": 6, sy: 9 } });
    expect(isSchoolActive(r, "7d")).toBe(false);
    expect(isSchoolActive(r, "30d")).toBe(true);
  });

  it("is never active with no accounts or no learners", () => {
    expect(isSchoolActive(row({ accounts: 0 }), "30d")).toBe(false);
    expect(isSchoolActive(row({ learners: 0, incomplete: 0 }), "30d")).toBe(false);
  });
});

describe("districtGroup", () => {
  it("combines numbered parts of one municipality", () => {
    expect(districtGroup("Malungon 1")).toBe("Malungon");
    expect(districtGroup("Malungon  4")).toBe("Malungon");
    expect(districtGroup("Glan II")).toBe("Glan");
    expect(districtGroup("Maasim")).toBe("Maasim");
    expect(districtGroup(null)).toBe("No district");
    expect(districtGroup("  ")).toBe("No district");
  });
});

describe("activeByDistrict", () => {
  it("counts active schools per district group, most active first", () => {
    const out = activeByDistrict(
      [
        row({ schoolId: "a", district: "Malungon 1" }),
        row({ schoolId: "b", district: "Malungon 3" }),
        row({ schoolId: "c", district: "Alabel" }),
        row({ schoolId: "d", district: "Alabel", accounts: 0 }),
      ],
      "30d"
    );
    expect(out).toEqual([
      { district: "Malungon", active: 2, schools: 2 },
      { district: "Alabel", active: 1, schools: 2 },
    ]);
  });
});

describe("districtAdminRating", () => {
  const now = new Date("2026-11-27T00:00:00Z");
  it("weighs covered schools 70% and sign-in recency 30%", () => {
    expect(districtAdminRating({ coveredSchools: 10, activeSchools: 10, lastLoginAt: now, now })).toBe(100);
    expect(districtAdminRating({ coveredSchools: 10, activeSchools: 5, lastLoginAt: null, now })).toBe(35);
    const fifteenDaysAgo = new Date(now.getTime() - 15 * 86_400_000);
    expect(districtAdminRating({ coveredSchools: 0, activeSchools: 0, lastLoginAt: fifteenDaysAgo, now })).toBe(15);
  });
});

describe("rateDistrictAdmins and topAdminsWithOthers", () => {
  const now = new Date("2026-11-27T00:00:00Z");
  const rows = [
    row({ schoolId: "a", district: "Malungon 1" }),
    row({ schoolId: "b", district: "Malungon 1", accounts: 0 }),
    row({ schoolId: "c", district: "Alabel" }),
  ];

  it("rates each admin from the schools of their own districts", () => {
    const rated = rateDistrictAdmins(
      [
        { id: "x", name: "Xena", districts: ["Malungon 1"], lastLoginAt: now },
        { id: "y", name: "Yuri", districts: ["Alabel", "Alabel"], lastLoginAt: now },
        { id: "z", name: "Zed", districts: [], lastLoginAt: null },
      ],
      rows,
      now
    );
    expect(rated.map((a) => [a.name, a.rating, a.activeSchools, a.coveredSchools])).toEqual([
      ["Yuri", 100, 1, 1],
      ["Xena", 65, 1, 2],
      ["Zed", 0, 0, 0],
    ]);
  });

  it("keeps the top five and averages the rest into Others", () => {
    const rated = [100, 90, 80, 70, 60, 40, 20].map((rating, i) => ({
      id: String(i),
      name: `A${i}`,
      rating,
      coveredSchools: 1,
      activeSchools: 1,
    }));
    const out = topAdminsWithOthers(rated);
    expect(out).toHaveLength(6);
    expect(out[5]).toEqual({ name: "Others (2)", value: 30, hint: "Average rating" });
    expect(topAdminsWithOthers(rated.slice(0, 3))).toHaveLength(3);
  });
});
