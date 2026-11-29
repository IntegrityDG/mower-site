import test from "node:test";
import assert from "node:assert/strict";
import {
  bulkDemoAreaAssignmentRows,
  demoDayPlanDateRange,
  validateBulkDemoAreaAssignment,
} from "../lib/demo-scheduling/area-planning";
import { createBulkDemoAreaAssignmentHandler } from "../lib/demo-scheduling/area-planning-handlers";
import { CUSTOM_DEMO_AREA_ID } from "../lib/demo-scheduling/public-area-planning";

const regionId = "10000000-0000-4000-8000-000000000010";
const cityId = "10000000-0000-4000-8000-000000000011";
const serviceDates = ["2026-11-30", "2026-12-01", "2026-12-03"];
const request = (value: unknown) => new Request("http://localhost/api/admin/demo-scheduling/day-plans", {
  method: "PATCH", body: JSON.stringify(value),
});

test("date ranges span months and leap days without including neighboring dates", () => {
  assert.deepEqual(demoDayPlanDateRange("2026-11-29", "2026-12-02"), ["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02"]);
  assert.deepEqual(demoDayPlanDateRange("2028-02-28", "2028-03-01"), ["2028-02-28", "2028-02-29", "2028-03-01"]);
  assert.equal(demoDayPlanDateRange("2026-12-02", "2026-11-29"), null);
  assert.equal(demoDayPlanDateRange("2026-02-29", "2026-03-01"), null);
  assert.equal(demoDayPlanDateRange("2026-01-01", "2026-04-01"), null);
});

test("bulk route validates authentication, selected dates, and custom location before saving", async () => {
  let writes = 0;
  const save = async () => { ++writes; return []; };
  const denied = createBulkDemoAreaAssignmentHandler({ isAdmin: async () => false, save });
  const allowed = createBulkDemoAreaAssignmentHandler({ isAdmin: async () => true, save });
  assert.equal((await denied(request({ regionId, serviceDates }))).status, 401);
  assert.equal((await allowed(request({ regionId, serviceDates: [] }))).status, 400);
  assert.equal((await allowed(request({ regionId, serviceDates: [...serviceDates, "2026-11-31"] }))).status, 400);
  assert.equal((await allowed(request({ regionId: CUSTOM_DEMO_AREA_ID, serviceDates }))).status, 400);
  assert.equal((await allowed(request({ regionId, cityId, customCity: "Kansas City", serviceDates }))).status, 400);
  assert.equal(writes, 0);
});

test("bulk route sends one location-only batch, skips deselected dates, and strips internal notes from client input", async () => {
  let writes = 0;
  const notes = new Map([["2026-11-30", "first note"], ["2026-12-01", "second note"], ["2026-12-02", "skip this day"]]);
  const endpoint = createBulkDemoAreaAssignmentHandler({ isAdmin: async () => true, save: async (value) => {
    ++writes;
    assert.deepEqual(value, { serviceDates, regionId, cityId: null, customCity: "Kansas City" });
    return bulkDemoAreaAssignmentRows(value, "2026-11-29T00:00:00.000Z").map((row) => {
      assert.deepEqual(Object.keys(row), ["service_date", "region_id", "city_id", "custom_city", "updated_at"]);
      return {
        id: row.service_date, serviceDate: row.service_date, regionId: row.region_id,
        cityId: row.city_id, customCity: row.custom_city, internalNote: notes.get(row.service_date) ?? null,
        createdAt: row.updated_at, updatedAt: row.updated_at,
      };
    });
  } });
  const response = await endpoint(request({
    regionId, customCity: " Kansas City ", internalNote: "must not be propagated",
    serviceDates: [serviceDates[2], ...serviceDates],
  }));
  assert.equal(response.status, 200);
  const { assignments } = await response.json();
  assert.deepEqual(assignments.map((assignment: { serviceDate: string }) => assignment.serviceDate), serviceDates);
  assert.deepEqual(assignments.map((assignment: { internalNote: string }) => assignment.internalNote), ["first note", "second note", null]);
  assert.equal(writes, 1);
  assert.equal(validateBulkDemoAreaAssignment({ regionId: CUSTOM_DEMO_AREA_ID, customCity: "Nashville, TN", serviceDates }).ok, true);
});
