import { describe, expect, it } from "vitest";
import { imitatedCompany } from "./companies";
import { findIdentifiers, normaliseUrl } from "./identifiers";

describe("UPI IDs and emails", () => {
  it.each(["pay to name@okaxis", "quickhire.demo@examplebank", "Send to name@ybl.", "name@paytm, then reply", "name @ybl", "NAME@OKSBI"])("reads a UPI ID in %j", (text) => {
    const found = findIdentifiers(text);
    expect(found.upi).toHaveLength(1);
    expect(found.email).toHaveLength(0);
  });

  it.each(["name@company.com", "Write to hr@greenvolt.example.", "a.b+c@mail.company.co.in", "hr@paytm.com"])("reads an email in %j", (text) => {
    const found = findIdentifiers(text);
    expect(found.email).toHaveLength(1);
    expect(found.upi).toHaveLength(0);
    expect(found.url).toHaveLength(0);
  });

  it("separates both in one message", () => {
    expect(findIdentifiers("Mail hr@acme.com or pay acme@okicici")).toMatchObject({ email: ["hr@acme.com"], upi: ["acme@okicici"] });
  });

  it("does not read a profile link as a UPI ID", () => {
    expect(findIdentifiers("https://medium.com/@someone").upi).toHaveLength(0);
  });
});

describe("phones", () => {
  it.each(["9876543210", "+91 98765 43210", "+91-9876543210", "09876543210", "987-654-3210", "https://wa.me/919876543210"])("normalises %j", (text) => {
    expect(findIdentifiers(text).phone).toEqual(["9876543210"]);
  });

  it.each(["order 123456789012345", "₹12,000", "2026-12-30", "1930"])("ignores %j", (text) => {
    expect(findIdentifiers(text).phone).toHaveLength(0);
  });

  it("also reads the phone number inside a UPI ID", () => {
    expect(findIdentifiers("9876543210@ybl")).toMatchObject({ upi: ["9876543210@ybl"], phone: ["9876543210"] });
  });
});

describe("links", () => {
  it("treats variants of one link as the same", () => {
    const variants = ["https://www.Apply.example/form/?utm=1", "http://apply.example/form", "apply.example/form."];
    expect(new Set(variants.map(normaliseUrl))).toEqual(new Set(["apply.example/form"]));
  });

  it.each(["tata-careers.xyz", "infosysjobs.online", "infosyss.com", "micros0ft.com", "careers.wipro.top", "tcs-hiring.in", "google.xyz"])("spots the imitation %s", (host) => {
    expect(imitatedCompany(host)).not.toBeNull();
  });

  it.each(["tata.com", "careers.google.com", "amazon.jobs", "amazon.in", "infosys.greenhouse.io", "forms.gle", "nimbusledger.example", "learnjobs.com", "unstop.com"])("accepts %s", (host) => {
    expect(imitatedCompany(host)).toBeNull();
  });
});
