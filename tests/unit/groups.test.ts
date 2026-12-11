import { describe, expect, it } from "vitest";
import { groupDisplayName, groupKind, groupStoredName } from "@/lib/groups";

describe("group names", () => {
  it("shows a surname as a family", () => {
    expect(groupDisplayName("Land")).toBe("The Land Family");
    expect(groupDisplayName("Van Buren")).toBe("The Van Buren Family");
    expect(groupKind("Land")).toBe("family");
  });
  it("shows teams as written", () => {
    expect(groupDisplayName("Marketing Team")).toBe("Marketing Team");
    expect(groupDisplayName("Night Shift Crew")).toBe("Night Shift Crew");
    expect(groupKind("Marketing Team")).toBe("team");
  });
  it("stores names by kind", () => {
    expect(groupStoredName("The Smith Family", "family")).toBe("Smith");
    expect(groupStoredName("Marketing", "team")).toBe("Marketing Team");
    expect(groupStoredName("Night Shift Crew", "team")).toBe("Night Shift Crew");
  });
});
