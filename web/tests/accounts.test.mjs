// Sign-in limits, invitations and sign-up through the real route handlers and the in-memory
// database (PGlite, used whenever DATABASE_URL is unset).
import assert from "node:assert/strict";
import { describe, it } from "node:test";

delete process.env.DATABASE_URL;

const { POST: login } = await import("../src/app/api/auth/login/route.ts");
const { POST: signup } = await import("../src/app/api/auth/signup/route.ts");
const { POST: demo } = await import("../src/app/api/auth/demo/route.ts");
const team = await import("../src/app/api/team/route.ts");
const invites = await import("../src/app/api/invites/route.ts");
const { GET: me } = await import("../src/app/api/me/route.ts");

const post = (body, { token, ip } = {}) =>
  new Request("http://localhost/api", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(ip ? { "x-forwarded-for": `${ip}, 10.0.0.1` } : {}),
    },
    body: JSON.stringify(body),
  });
const get = (path, token) => new Request(`http://localhost${path}`, { headers: { authorization: `Bearer ${token}` } });
const tokenOf = async (res) => (await res.json()).token;

describe("sign-in limit", () => {
  it("pauses an address after ten wrong passwords, without affecting other addresses", async () => {
    for (let i = 0; i < 10; i++) {
      const res = await login(post({ email: "owner@ledgerline.demo", password: "wrong" }, { ip: "203.0.113.7" }));
      assert.equal(res.status, 401);
    }
    const blocked = await login(post({ email: "owner@ledgerline.demo", password: "demo1234" }, { ip: "203.0.113.7" }));
    assert.equal(blocked.status, 429);
    assert.match((await blocked.json()).error, /Wait 10 minutes/);
    const other = await login(post({ email: "owner@ledgerline.demo", password: "demo1234" }, { ip: "198.51.100.2" }));
    assert.equal(other.status, 200);
  });

  it("asks for both fields before counting a try", async () => {
    const res = await login(post({ email: "" }, { ip: "192.0.2.50" }));
    assert.equal(res.status, 400);
  });

  it("allows five sign-ups an hour from one address", async () => {
    const ip = "192.0.2.99";
    for (let i = 0; i < 5; i++) {
      const res = await signup(
        post(
          { name: "Tess Tester", email: `tess${i}@example.com`, password: "longenough", company: `Tess Co ${i}` },
          { ip },
        ),
      );
      assert.equal(res.status, 200, `sign-up ${i}`);
    }
    const sixth = await signup(
      post({ name: "Tess Tester", email: "tess9@example.com", password: "longenough", company: "Tess Co 9" }, { ip }),
    );
    assert.equal(sixth.status, 429);
  });

  it("refuses a second account with the same email", async () => {
    const body = { name: "Dup Person", email: "dup@example.com", password: "longenough", company: "Dup Co" };
    assert.equal((await signup(post(body, { ip: "192.0.2.10" }))).status, 200);
    const again = await signup(post({ ...body, email: "DUP@example.com" }, { ip: "192.0.2.11" }));
    assert.equal(again.status, 409);
  });
});

describe("team invitations", () => {
  it("lets an invited person sign up with that email and join the team, no company needed", async () => {
    const owner = await tokenOf(await demo(post({ role: "other" })));
    const res = await team.POST(
      post({ name: "New Hire", email: "newhire@example.com", role: "member" }, { token: owner }),
    );
    assert.equal(res.status, 200);
    const joined = await signup(
      post({ name: "Nia Hire", email: "newhire@example.com", password: "longenough" }, { ip: "192.0.2.20" }),
    );
    assert.equal(joined.status, 200);
    const body = await joined.json();
    assert.equal(body.joined, 1);
    const who = await (await me(get("/api/me", body.token))).json();
    assert.equal(who.company.name, "Kingston Fix-It");
    assert.equal(who.role, "member");
    assert.equal(who.user.name, "Nia Hire");
  });

  it("shows an existing user their invitation and lets them accept it", async () => {
    const outsider = await tokenOf(
      await signup(
        post(
          { name: "Omar Outside", email: "omar@example.com", password: "longenough", company: "Omar Co" },
          { ip: "192.0.2.30" },
        ),
      ),
    );
    const owner = await tokenOf(await demo(post({ role: "owner" })));
    assert.equal((await team.POST(post({ email: "omar@example.com", role: "viewer" }, { token: owner }))).status, 200);
    const list = await (await invites.GET(get("/api/invites", outsider))).json();
    assert.equal(list.invites.length, 1);
    assert.equal(list.invites[0].name, "Blue Mahoe Coffee");
    assert.equal((await invites.POST(post({ companyId: 999999, accept: true }, { token: outsider }))).status, 404);
    const accepted = await invites.POST(
      post({ companyId: list.invites[0].company_id, accept: true }, { token: outsider }),
    );
    assert.equal(accepted.status, 200);
    const who = await (await me(get("/api/me", outsider))).json();
    assert.equal(who.company.name, "Blue Mahoe Coffee");
    assert.equal(who.role, "viewer");
    assert.equal(who.companies.length, 2);
  });

  it("keeps the demo logins on the demo team", async () => {
    const admin = await tokenOf(await demo(post({ role: "admin" })));
    const people = await (await team.GET(get("/api/team", admin))).json();
    const member = people.members.find((m) => m.email === "member@ledgerline.demo");
    const { DELETE } = await import("../src/app/api/team/[id]/route.ts");
    const res = await DELETE(
      new Request("http://localhost/api", { method: "DELETE", headers: { authorization: `Bearer ${admin}` } }),
      {
        params: Promise.resolve({ id: String(member.id) }),
      },
    );
    assert.equal(res.status, 403);
    assert.match((await res.json()).error, /demo team stays/);
  });
});
