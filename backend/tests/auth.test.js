const assert = require("node:assert/strict");
const {
  after,
  before,
  test,
} = require("node:test");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const request = require("supertest");

process.env.JWT_SECRET = "test-secret-with-more-than-thirty-two-characters";

const app = require("../app");
const TodoItem = require("../models/TodoItem");
const User = require("../models/User");

let users = [];
let todos = [];
const persistedUserProfiles = new Map();
const originalUserMethods = {
  create: User.create,
  findOne: User.findOne,
  findById: User.findById,
  updateOne: User.updateOne,
};
const originalUserSave = User.prototype.save;
const originalTodoMethods = {
  create: TodoItem.create,
  find: TodoItem.find,
  findOne: TodoItem.findOne,
  findOneAndDelete: TodoItem.findOneAndDelete,
  findOneAndUpdate: TodoItem.findOneAndUpdate,
};
const originalTodoSave = TodoItem.prototype.save;

const valuesMatch = (actual, expected) => {
  if (expected && typeof expected === "object" && "$exists" in expected) {
    return (actual != null) === expected.$exists;
  }
  if (expected && typeof expected === "object" && "$ne" in expected) {
    return !valuesMatch(actual, expected.$ne);
  }
  if (actual == null || expected == null) return actual === expected;
  return actual.toString() === expected.toString();
};
const matchesTodo = (todo, query) =>
  Object.entries(query).every(([field, value]) => valuesMatch(todo[field], value));

before(async () => {
  User.create = async (data) => {
    if (users.some((user) => user.email === data.email)) {
      const error = new Error("Duplicate email");
      error.code = 11000;
      throw error;
    }

    const user = new User(data);
    users.push(user);
    persistedUserProfiles.set(user._id.toString(), {
      name: user.name,
      email: user.email,
    });
    return user;
  };
  User.findOne = (query) => ({
    select: async () =>
      users.find((user) =>
        query.email
          ? user.email === query.email
          : user._id.toString() === query._id.toString()
      ) || null,
  });
  User.findById = async (id) =>
    users.find((user) => user._id.toString() === id.toString()) || null;
  User.updateOne = async (query, update) => {
    const user = users.find((item) =>
      item._id.toString() === query._id.toString() &&
      item.tokenVersion === query.tokenVersion
    );
    if (user) {
      if (update.$set) {
        Object.assign(user, update.$set);
      }
      user.tokenVersion += update.$inc.tokenVersion;
    }
    return { matchedCount: user ? 1 : 0 };
  };
  User.prototype.save = async function save() {
    const userId = this._id.toString();
    const persistedProfile = persistedUserProfiles.get(userId);
    const duplicate = users.find(
      (user) =>
        user._id.toString() !== userId &&
        persistedUserProfiles.get(user._id.toString()).email === this.email,
    );
    if (duplicate) {
      this.name = persistedProfile.name;
      this.email = persistedProfile.email;
      const error = new Error("Duplicate email");
      error.code = 11000;
      throw error;
    }
    persistedUserProfiles.set(userId, {
      name: this.name,
      email: this.email,
    });
    return this;
  };

  TodoItem.create = async (data) => {
    const todo = new TodoItem(data);
    todos.push(todo);
    return todo;
  };
  TodoItem.find = (query) => ({
    sort: async () => todos.filter((todo) => todo.user.toString() === query.user.toString()),
  });
  TodoItem.findOne = async (query) =>
    todos.find((todo) => matchesTodo(todo, query)) || null;
  TodoItem.findOneAndDelete = async (query) => {
    const index = todos.findIndex((todo) =>
      todo._id.toString() === query._id.toString() &&
      todo.user.toString() === query.user.toString()
    );
    return index === -1 ? null : todos.splice(index, 1)[0];
  };
  TodoItem.findOneAndUpdate = async (query, update, options = {}) => {
    let todo = todos.find((item) => matchesTodo(item, query));
    if (todo) {
      if (update.$set) Object.assign(todo, update.$set);
      if (!update.$set && !update.$setOnInsert) Object.assign(todo, update);
    } else if (options.upsert) {
      const insertFields = Object.fromEntries(
        Object.entries(query).filter(([, value]) =>
          !value || typeof value !== "object" || !Object.keys(value).some((key) => key.startsWith("$"))
        ),
      );
      todo = new TodoItem({
        ...insertFields,
        ...(update.$setOnInsert || {}),
      });
      todos.push(todo);
    }
    return todo || null;
  };
  TodoItem.prototype.save = async function save() {
    return this;
  };
});

after(async () => {
  Object.assign(User, originalUserMethods);
  User.prototype.save = originalUserSave;
  Object.assign(TodoItem, originalTodoMethods);
  TodoItem.prototype.save = originalTodoSave;
});

const register = (agent, overrides = {}) =>
  agent.post("/api/auth/register").send({
    name: "Test User",
    email: "test@example.com",
    password: "secure-password-123",
    ...overrides,
  });

test("registration validates input, normalizes email, and stores only a password hash", async () => {
  users = [];
  todos = [];
  const agent = request.agent(app);

  const missingFields = await agent.post("/api/auth/register").send({});
  assert.equal(missingFields.status, 400);

  const response = await register(agent, { email: "  TEST@example.com " });
  assert.equal(response.status, 201);
  assert.equal(response.body.data.user.email, "test@example.com");
  assert.equal("password" in response.body.data.user, false);
  assert.match(response.headers["set-cookie"][0], /HttpOnly/i);

  const user = users.find((item) => item.email === "test@example.com");
  assert.notEqual(user.password, "secure-password-123");
  assert.equal(await bcrypt.compare("secure-password-123", user.password), true);

  const duplicate = await register(request.agent(app));
  assert.equal(duplicate.status, 409);
});

test("login and current-user endpoint reject invalid credentials and expired tokens", async () => {
  users = [];
  todos = [];
  const agent = request.agent(app);
  await register(agent);
  assert.equal((await agent.get("/api/auth/me")).status, 200);

  const invalidLogin = await request(app)
    .post("/api/auth/login")
    .send({ email: "test@example.com", password: "incorrect-password" });
  assert.equal(invalidLogin.status, 401);

  const loginAgent = request.agent(app);
  const validLogin = await loginAgent
    .post("/api/auth/login")
    .send({ email: "TEST@example.com", password: "secure-password-123" });
  assert.equal(validLogin.status, 200);
  assert.match(validLogin.headers["set-cookie"][0], /HttpOnly/i);

  const currentUser = await loginAgent.get("/api/auth/me");
  assert.equal(currentUser.status, 200);
  assert.equal(currentUser.body.data.user.email, "test@example.com");
  assert.equal("password" in currentUser.body.data.user, false);

  const unauthenticated = await request(app).get("/api/auth/me");
  assert.equal(unauthenticated.status, 401);

  const expiredToken = jwt.sign(
    {},
    process.env.JWT_SECRET,
    { subject: users[0]._id.toString(), expiresIn: -1 }
  );
  const expired = await request(app)
    .get("/api/auth/me")
    .set("Cookie", `auth_token=${expiredToken}`);
  assert.equal(expired.status, 401);
});

test("profile updates normalize allowed fields and return only the public user", async () => {
  users = [];
  todos = [];
  const agent = request.agent(app);
  await register(agent);

  const response = await agent.patch("/api/auth/me").send({
    name: "  Updated User  ",
    email: "  UPDATED@example.com ",
  });

  assert.equal(response.status, 200);
  assert.deepEqual(response.body.data.user, {
    id: users[0]._id.toString(),
    name: "Updated User",
    email: "updated@example.com",
  });
  assert.equal("password" in response.body.data.user, false);
  assert.equal("tokenVersion" in response.body.data.user, false);
  assert.notEqual(users[0].password, "secure-password-123");

  const currentUser = await agent.get("/api/auth/me");
  assert.equal(currentUser.body.data.user.name, "Updated User");
  assert.equal(currentUser.body.data.user.email, "updated@example.com");
});

test("profile updates reject empty bodies, unsupported fields, and invalid values", async () => {
  users = [];
  todos = [];
  const agent = request.agent(app);
  await register(agent);

  const invalidUpdates = [
    [{}, 400],
    [{ name: "   " }, 400],
    [{ name: "x".repeat(101) }, 400],
    [{ name: 123 }, 400],
    [{ email: "not-an-email" }, 400],
    [{ email: "x".repeat(245) + "@example.com" }, 400],
    [{ email: 123 }, 400],
    [{ password: "new-password-123" }, 400],
    [{ _id: users[0]._id.toString() }, 400],
    [{ tokenVersion: 0 }, 400],
    [{ role: "admin" }, 400],
  ];

  for (const [update, expectedStatus] of invalidUpdates) {
    const response = await agent.patch("/api/auth/me").send(update);
    assert.equal(response.status, expectedStatus, JSON.stringify(update));
  }

  assert.equal(users[0].name, "Test User");
  assert.equal(users[0].email, "test@example.com");
});

test("profile updates reject duplicate emails and require authentication", async () => {
  users = [];
  todos = [];
  const owner = request.agent(app);
  const otherUser = request.agent(app);
  await register(owner, { email: "owner@example.com" });
  await register(otherUser, { email: "other@example.com" });

  const duplicate = await owner.patch("/api/auth/me").send({
    email: " OTHER@example.com ",
  });
  assert.equal(duplicate.status, 409);
  assert.equal(users[0].email, "owner@example.com");

  const unauthenticated = await request(app)
    .patch("/api/auth/me")
    .send({ name: "Changed" });
  assert.equal(unauthenticated.status, 401);
  assert.equal(users[0].name, "Test User");
});

test("password changes validate fields and reject invalid passwords", async () => {
  users = [];
  todos = [];
  const agent = request.agent(app);
  await register(agent);

  const invalidUpdates = [
    [{}, 400],
    [{ newPassword: "new-secure-password" }, 400],
    [{ currentPassword: "secure-password-123" }, 400],
    [{ currentPassword: "", newPassword: "new-secure-password" }, 400],
    [{ currentPassword: "secure-password-123", newPassword: "" }, 400],
    [{ currentPassword: "secure-password-123", newPassword: "short" }, 400],
    [
      {
        currentPassword: "secure-password-123",
        newPassword: "é".repeat(37),
      },
      400,
    ],
    [
      {
        currentPassword: "secure-password-123",
        newPassword: "secure-password-123",
      },
      400,
    ],
    [
      {
        currentPassword: "secure-password-123",
        newPassword: "new-secure-password",
        userId: users[0]._id.toString(),
      },
      400,
    ],
  ];

  for (const [update, expectedStatus] of invalidUpdates) {
    const response = await agent.patch("/api/auth/me/password").send(update);
    assert.equal(response.status, expectedStatus, JSON.stringify(update));
  }

  const wrongCurrentPassword = await agent
    .patch("/api/auth/me/password")
    .send({
      currentPassword: "incorrect-password",
      newPassword: "new-secure-password",
    });
  assert.equal(wrongCurrentPassword.status, 400);

  const unauthenticated = await request(app)
    .patch("/api/auth/me/password")
    .send({
      currentPassword: "secure-password-123",
      newPassword: "new-secure-password",
    });
  assert.equal(unauthenticated.status, 401);
  assert.equal(await bcrypt.compare("secure-password-123", users[0].password), true);
});

test("password changes revoke old sessions and allow login with the new password", async () => {
  users = [];
  todos = [];
  const originalSession = request.agent(app);
  const registration = await register(originalSession);
  const oldCookie = registration.headers["set-cookie"][0].split(";")[0];

  const response = await originalSession
    .patch("/api/auth/me/password")
    .send({
      currentPassword: "secure-password-123",
      newPassword: "new-secure-password",
    });

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
    success: true,
    message: "Password changed successfully.",
  });
  assert.equal(JSON.stringify(response.body).includes(users[0].password), false);
  assert.notEqual(users[0].password, "new-secure-password");
  assert.equal(await bcrypt.compare("new-secure-password", users[0].password), true);
  assert.equal(users[0].tokenVersion, 1);

  const oldSessionReplay = await request(app)
    .get("/api/auth/me")
    .set("Cookie", oldCookie);
  assert.equal(oldSessionReplay.status, 401);

  const newSession = request.agent(app);
  const login = await newSession
    .post("/api/auth/login")
    .send({ email: "test@example.com", password: "new-secure-password" });
  assert.equal(login.status, 200);
  assert.equal("password" in login.body.data.user, false);
  assert.equal(JSON.stringify(login.body).includes(users[0].password), false);
});

test("password change preflight requests allow PATCH", async () => {
  const preflight = await request(app)
    .options("/api/auth/me/password")
    .set("Origin", "https://task-management-application-rushi.vercel.app")
    .set("Access-Control-Request-Method", "PATCH");

  assert.equal(preflight.status, 204);
  assert.match(preflight.headers["access-control-allow-methods"], /PATCH/);
});

test("task reads and mutations are isolated to the authenticated user", async () => {
  users = [];
  todos = [];
  const owner = request.agent(app);
  const otherUser = request.agent(app);
  await register(owner, { email: "owner@example.com" });
  await register(otherUser, { email: "other@example.com" });

  const created = await owner
    .post("/api/todo")
    .send({ task: "Private task", date: "2026-12-01" });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.status, "Pending");
  assert.equal(created.body.data.recurrence, "None");
  assert.equal(created.body.data.completed, false);
  const todoId = created.body.data._id;

  const otherUsersTodos = await otherUser.get("/api/todo");
  assert.equal(otherUsersTodos.status, 200);
  assert.equal(otherUsersTodos.body.count, 0);

  const unauthenticatedTodos = await request(app).get("/api/todo");
  assert.equal(unauthenticatedTodos.status, 401);

  const forbiddenUpdate = await otherUser
    .put(`/api/todo/${todoId}`)
    .send({ task: "Changed", date: "2026-12-02" });
  assert.equal(forbiddenUpdate.status, 404);

  const forbiddenDelete = await otherUser.delete(`/api/todo/${todoId}`);
  assert.equal(forbiddenDelete.status, 404);

  const ownerTodos = await owner.get("/api/todo");
  assert.equal(ownerTodos.body.count, 1);

  const updated = await owner
    .put(`/api/todo/${todoId}`)
    .send({ task: "Updated task", date: "2026-12-02" });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.task, "Updated task");

  const forbiddenCompletion = await otherUser.put(`/api/todo/${todoId}/completed`);
  assert.equal(forbiddenCompletion.status, 404);

  const completed = await owner.put(`/api/todo/${todoId}/completed`);
  assert.equal(completed.status, 200);
  assert.equal(completed.body.data.status, "Completed");
  assert.equal(completed.body.data.completed, true);

  const pending = await owner.put(`/api/todo/${todoId}/completed`);
  assert.equal(pending.body.data.status, "Pending");
  assert.equal(pending.body.data.completed, false);

  const deleted = await owner.delete(`/api/todo/${todoId}`);
  assert.equal(deleted.status, 200);
  assert.equal((await owner.get("/api/todo")).body.count, 0);
});

test("completing a recurring task creates one pending occurrence and preserves its series", async () => {
  users = [];
  todos = [];
  const owner = request.agent(app);
  const otherUser = request.agent(app);
  await register(owner, { email: "recurrence-owner@example.com" });
  await register(otherUser, { email: "recurrence-other@example.com" });

  const created = await owner.post("/api/todo").send({
    task: "Prepare report",
    date: "2026-02-27",
    description: "Quarterly report",
    priority: "High",
    category: "Work",
    recurrence: { type: "Custom", interval: 2, unit: "days" },
  });
  assert.equal(created.status, 201);
  const original = created.body.data;
  assert.deepEqual(original.recurrence, {
    type: "Custom",
    unit: "days",
    interval: 2,
  });

  const forbidden = await otherUser.put(`/api/todo/${original._id}/completed`);
  assert.equal(forbidden.status, 404);
  assert.equal(todos.length, 1);

  const completed = await owner.put(`/api/todo/${original._id}/completed`);
  assert.equal(completed.status, 200);
  assert.equal(completed.body.data.status, "Completed");

  const nextOccurrence = todos.find(
    (todo) => todo.generatedFrom?.toString() === original._id,
  );
  assert.ok(nextOccurrence);
  assert.equal(todos.length, 2);
  assert.equal(todos[0].status, "Completed");
  assert.equal(nextOccurrence.status, "Pending");
  assert.equal(nextOccurrence.date.toISOString().slice(0, 10), "2026-03-01");
  assert.equal(nextOccurrence.task, original.task);
  assert.equal(nextOccurrence.description, original.description);
  assert.equal(nextOccurrence.priority, original.priority);
  assert.equal(nextOccurrence.category, original.category);
  assert.deepEqual(nextOccurrence.recurrence, original.recurrence);
  assert.equal(nextOccurrence.user.toString(), todos[0].user.toString());
  assert.equal(
    nextOccurrence.recurrenceSeriesId.toString(),
    original.recurrenceSeriesId,
  );
  assert.equal(nextOccurrence.recurrenceSequence, 2);
  assert.equal(nextOccurrence.generatedFrom.toString(), original._id);
});

test("creating a completed recurring task generates one pending occurrence", async () => {
  users = [];
  todos = [];
  const owner = request.agent(app);
  await register(owner, { email: "completed-recurrence-owner@example.com" });

  const recurrence = { type: "Custom", interval: 2, unit: "days" };
  const created = await owner.post("/api/todo").send({
    task: "Submit report",
    date: "2026-12-30",
    description: "Send the final report",
    priority: "High",
    category: "Work",
    recurrence,
    status: "Completed",
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.status, "Completed");
  assert.equal(created.body.data.completed, true);
  assert.equal(todos.length, 2);

  const original = todos.find(
    (todo) => todo.recurrenceSequence === 1,
  );
  const nextOccurrence = todos.find(
    (todo) => todo.recurrenceSequence === 2,
  );
  assert.ok(original);
  assert.ok(nextOccurrence);
  assert.equal(original.status, "Completed");
  assert.equal(nextOccurrence.status, "Pending");
  assert.equal(nextOccurrence.date.toISOString().slice(0, 10), "2027-01-01");
  assert.equal(nextOccurrence.task, original.task);
  assert.equal(nextOccurrence.description, original.description);
  assert.equal(nextOccurrence.priority, original.priority);
  assert.equal(nextOccurrence.category, original.category);
  assert.deepEqual(nextOccurrence.recurrence, recurrence);
  assert.equal(nextOccurrence.user.toString(), original.user.toString());
  assert.equal(
    nextOccurrence.recurrenceSeriesId.toString(),
    original.recurrenceSeriesId.toString(),
  );
  assert.equal(nextOccurrence.recurrenceSequence, 2);
  assert.equal(nextOccurrence.generatedFrom.toString(), original._id.toString());

  const repeatedCompletions = await Promise.all([
    owner.put(`/api/todo/${original._id}/completed`),
    owner.put(`/api/todo/${original._id}/completed`),
  ]);
  assert.deepEqual(repeatedCompletions.map((response) => response.status), [200, 200]);
  assert.equal(todos.length, 2);
});

test("monthly task occurrences retain the original day-of-month anchor", async () => {
  users = [];
  todos = [];
  const owner = request.agent(app);
  await register(owner, { email: "monthly-anchor@example.com" });

  const created = await owner.post("/api/todo").send({
    task: "Monthly report",
    date: "2025-01-31",
    recurrence: { type: "Monthly" },
  });
  assert.equal(created.status, 201);
  assert.equal("recurrenceAnchorDay" in created.body.data, false);

  let occurrence = todos[0];
  for (const expectedDate of ["2025-02-28", "2025-03-31"]) {
    const completed = await owner.put(`/api/todo/${occurrence._id}/completed`);
    assert.equal(completed.status, 200);

    const previousOccurrenceId = occurrence._id.toString();
    occurrence = todos.find(
      (todo) => todo.generatedFrom?.toString() === previousOccurrenceId,
    );
    assert.ok(occurrence);
    assert.equal(occurrence.date.toISOString().slice(0, 10), expectedDate);
    assert.equal(occurrence.recurrenceAnchorDay, 31);
  }
});

test("repeated and concurrent recurring completion requests create no duplicates", async () => {
  users = [];
  todos = [];
  const owner = request.agent(app);
  await register(owner, { email: "concurrent-owner@example.com" });

  const created = await owner.post("/api/todo").send({
    task: "Review build",
    date: "2026-12-31",
    recurrence: { type: "Daily" },
  });
  assert.equal(created.status, 201);
  assert.deepEqual(created.body.data.recurrence, {
    type: "Daily",
    unit: "days",
    interval: 1,
  });
  const completionUrl = `/api/todo/${created.body.data._id}/completed`;

  const responses = await Promise.all([
    owner.put(completionUrl),
    owner.put(completionUrl),
  ]);
  assert.deepEqual(responses.map((response) => response.status), [200, 200]);
  assert.equal(todos.length, 2);
  assert.equal(todos[0].status, "Completed");
  assert.equal(todos[1].status, "Pending");
  assert.equal(todos[1].recurrenceSequence, 2);
  assert.equal(
    todos.filter(
      (todo) =>
        todo.recurrenceSeriesId?.toString() === todos[0]._id.toString() &&
        todo.recurrenceSequence === 2,
    ).length,
    1,
  );
  assert.equal(todos[0].user.toString(), users[0]._id.toString());
  assert.equal(todos[1].user.toString(), todos[0].user.toString());

  const originalFindOneAndUpdate = TodoItem.findOneAndUpdate;
  let duplicateKeySimulated = false;
  TodoItem.findOneAndUpdate = async (query, update, options) => {
    if (update.$setOnInsert && !duplicateKeySimulated) {
      duplicateKeySimulated = true;
      const error = new Error("Simulated duplicate-key upsert race.");
      error.code = 11000;
      throw error;
    }
    return originalFindOneAndUpdate(query, update, options);
  };

  try {
    const repeated = await owner.put(completionUrl);
    assert.equal(repeated.status, 200);
    assert.equal(repeated.body.data.status, "Completed");
    assert.equal(duplicateKeySimulated, true);
    assert.equal(todos.length, 2);
    assert.equal(todos[0].status, "Completed");
    assert.equal(
      todos.filter((todo) => todo.recurrenceSequence === 2).length,
      1,
    );
  } finally {
    TodoItem.findOneAndUpdate = originalFindOneAndUpdate;
  }
});

test("one-time and disabled recurrence tasks do not generate occurrences", async () => {
  users = [];
  todos = [];
  const owner = request.agent(app);
  await register(owner, { email: "one-time-owner@example.com" });

  const oneTime = await owner.post("/api/todo").send({
    task: "One-time task",
    date: "2026-12-01",
    status: "Completed",
  });
  const disabled = await owner.post("/api/todo").send({
    task: "Disabled recurring task",
    date: "2026-12-02",
    recurrence: { enabled: false },
    status: "Completed",
  });
  assert.equal(oneTime.status, 201);
  assert.equal(disabled.status, 201);
  assert.equal(oneTime.body.data.status, "Completed");
  assert.equal(disabled.body.data.status, "Completed");
  assert.equal(disabled.body.data.recurrence, "None");

  const legacyUser = users.find(
    (user) => user.email === "one-time-owner@example.com",
  );
  todos.push({
    _id: "legacy-missing-recurrence",
    user: legacyUser._id,
    task: "Legacy task",
    date: new Date("2026-12-03T00:00:00.000Z"),
    status: "Pending",
    toObject() {
      return {
        _id: this._id,
        user: this.user,
        task: this.task,
        date: this.date,
        status: this.status,
      };
    },
  });
  const listed = await owner.get("/api/todo");
  assert.equal(
    listed.body.data.find((item) => item._id === "legacy-missing-recurrence")
      .recurrence,
    "None",
  );

  const oneTimePending = await owner.put(
    `/api/todo/${oneTime.body.data._id}/completed`,
  );
  const disabledPending = await owner.put(
    `/api/todo/${disabled.body.data._id}/completed`,
  );
  assert.equal(oneTimePending.body.data.status, "Pending");
  assert.equal(disabledPending.body.data.status, "Pending");
  assert.equal(todos.length, 3);
});

test("recurrence enabled on an existing task receives series metadata and generates on status update", async () => {
  users = [];
  todos = [];
  const owner = request.agent(app);
  await register(owner, { email: "updated-recurrence-owner@example.com" });

  const created = await owner.post("/api/todo").send({
    task: "Plan sprint",
    date: "2026-12-01",
  });
  const configured = await owner.put(`/api/todo/${created.body.data._id}`).send({
    recurrence: { type: "Weekly", interval: 2 },
  });
  assert.equal(configured.status, 200);
  assert.deepEqual(configured.body.data.recurrence, {
    type: "Weekly",
    unit: "weeks",
    interval: 2,
  });

  const completed = await owner.put(`/api/todo/${created.body.data._id}`).send({
    status: "Completed",
  });
  assert.equal(completed.status, 200);
  assert.equal(completed.body.data.status, "Completed");
  assert.equal(completed.body.data.recurrenceSeriesId, created.body.data._id);
  assert.equal(completed.body.data.recurrenceSequence, 1);
  assert.equal(todos.length, 2);
  assert.equal(todos[1].date.toISOString().slice(0, 10), "2026-12-15");
  assert.equal(todos[1].generatedFrom.toString(), created.body.data._id);
});

test("task metadata and legacy completed input map to the canonical status", async () => {
  users = [];
  todos = [];
  const agent = request.agent(app);
  await register(agent);

  const inProgress = await agent.post("/api/todo").send({
    task: "Prepare exam",
    date: "2026-12-20",
    description: "Review lecture notes",
    priority: "High",
    category: "Study",
    status: "In Progress",
    completed: false,
  });
  assert.equal(inProgress.status, 201);
  assert.equal(inProgress.body.data.description, "Review lecture notes");
  assert.equal(inProgress.body.data.priority, "High");
  assert.equal(inProgress.body.data.category, "Study");
  assert.equal(inProgress.body.data.status, "In Progress");
  assert.equal(inProgress.body.data.recurrence, "None");
  assert.equal(inProgress.body.data.completed, false);
  assert.equal("completed" in todos[0].toObject({ virtuals: false }), false);

  const legacyCompleted = await agent.post("/api/todo").send({
    task: "Submit assignment",
    date: "2026-12-21",
    completed: true,
  });
  assert.equal(legacyCompleted.status, 201);
  assert.equal(legacyCompleted.body.data.status, "Completed");
  assert.equal(legacyCompleted.body.data.completed, true);

  const legacyPending = await agent.post("/api/todo").send({
    task: "Read chapter",
    date: "2026-12-22",
    completed: false,
  });
  assert.equal(legacyPending.body.data.status, "Pending");
  assert.equal(legacyPending.body.data.completed, false);

  const conflictingStatus = await agent.post("/api/todo").send({
    task: "Conflicting task",
    date: "2026-12-23",
    status: "In Progress",
    completed: true,
  });
  assert.equal(conflictingStatus.status, 400);
});

test("task updates whitelist fields and preserve ownership and omitted metadata", async () => {
  users = [];
  todos = [];
  const agent = request.agent(app);
  const otherUser = request.agent(app);
  await register(agent, { email: "task-owner@example.com" });
  await register(otherUser, { email: "task-other@example.com" });

  const created = await agent.post("/api/todo").send({
    task: "Owned task",
    date: "2026-12-20",
    description: "Keep this description",
    status: "In Progress",
  });
  const todoId = created.body.data._id;

  const oldClientUpdate = await agent.put(`/api/todo/${todoId}`).send({
    task: "Updated task",
    date: "2026-12-21",
  });
  assert.equal(oldClientUpdate.status, 200);
  assert.equal(oldClientUpdate.body.data.description, "Keep this description");
  assert.equal(oldClientUpdate.body.data.status, "In Progress");

  const metadataUpdate = await agent.put(`/api/todo/${todoId}`).send({
    priority: "High",
    category: "Work",
    status: "Completed",
    recurrence: "None",
    description: "Updated description",
  });
  assert.equal(metadataUpdate.status, 200);
  assert.equal(metadataUpdate.body.data.priority, "High");
  assert.equal(metadataUpdate.body.data.category, "Work");
  assert.equal(metadataUpdate.body.data.status, "Completed");
  assert.equal(metadataUpdate.body.data.recurrence, "None");
  assert.equal(metadataUpdate.body.data.description, "Updated description");
  assert.equal(metadataUpdate.body.data.completed, true);

  const forgedOwner = await agent.put(`/api/todo/${todoId}`).send({
    user: todos[0].user.toString(),
  });
  assert.equal(forgedOwner.status, 400);

  const otherUserUpdate = await otherUser.put(`/api/todo/${todoId}`).send({
    status: "Completed",
  });
  assert.equal(otherUserUpdate.status, 404);
  assert.equal(todos[0].user.toString(), users[0]._id.toString());
});

test("production auth cookies are Secure and cross-site compatible; disallowed origins are blocked", async () => {
  users = [];
  todos = [];
  const previousNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";

  try {
    const response = await register(request.agent(app), {
      email: "production@example.com",
    });
    const cookie = response.headers["set-cookie"][0];
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /Secure/i);
    assert.match(cookie, /SameSite=None/i);
  } finally {
    if (previousNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = previousNodeEnv;
    }
  }

  const rejectedOrigin = await request(app)
    .post("/api/auth/login")
    .set("Origin", "https://untrusted.example")
    .send({ email: "test@example.com", password: "secure-password-123" });
  assert.equal(rejectedOrigin.status, 403);
});

test("task creation and updates reject invalid text and dates", async () => {
  users = [];
  todos = [];
  const agent = request.agent(app);
  await register(agent);

  const missingDate = await agent
    .post("/api/todo")
    .send({ task: "Missing date" });
  assert.equal(missingDate.status, 400);
  assert.equal(missingDate.body.message, "A valid date is required.");

  const emptyDate = await agent
    .post("/api/todo")
    .send({ task: "Empty date", date: "" });
  assert.equal(emptyDate.status, 400);

  const validDateOnly = await agent
    .post("/api/todo")
    .send({ task: "Date-only task", date: "2026-12-20" });
  assert.equal(validDateOnly.status, 201);
  assert.equal(validDateOnly.body.data.date.slice(0, 10), "2026-12-20");

  for (const [date, expected] of [
    ["2026-12-20T09:30:00.000Z", "2026-12-20T09:30:00.000Z"],
    ["2026-12-20T09:30:00+05:30", "2026-12-20T04:00:00.000Z"],
  ]) {
    const validDateTime = await agent
      .post("/api/todo")
      .send({ task: "Date-time task", date });
    assert.equal(validDateTime.status, 201);
    assert.equal(new Date(validDateTime.body.data.date).toISOString(), expected);
  }

  const whitespaceTask = await agent
    .post("/api/todo")
    .send({ task: "   ", date: "2026-12-01" });
  assert.equal(whitespaceTask.status, 400);

  const longTask = await agent
    .post("/api/todo")
    .send({ task: "x".repeat(501), date: "2026-12-01" });
  assert.equal(longTask.status, 400);

  const invalidDate = await agent
    .post("/api/todo")
    .send({ task: "Valid task", date: "2026-02-30" });
  const invalidDates = [
    invalidDate,
    await agent.post("/api/todo").send({
      task: "Invalid date-time",
      date: "2026-02-30T00:00:00Z",
    }),
    await agent.post("/api/todo").send({
      task: "Invalid month",
      date: "2026-13-01",
    }),
    await agent.post("/api/todo").send({
      task: "Invalid day",
      date: "2026-12-00",
    }),
    await agent.post("/api/todo").send({
      task: "Malformed date-time",
      date: "2026-12-20T25:00:00Z",
    }),
    await agent.post("/api/todo").send({
      task: "Malformed timezone",
      date: "2026-12-20T10:30:00+99:00",
    }),
  ];
  for (const response of invalidDates) {
    assert.equal(response.status, 400);
    assert.equal(response.body.message, "A valid date is required.");
  }

  for (const [field, value] of [
    ["priority", "Urgent"],
    ["category", "Family"],
    ["status", "Blocked"],
    ["recurrence", "Daily"],
    ["description", "x".repeat(5001)],
  ]) {
    const invalidField = await agent
      .post("/api/todo")
      .send({ task: "Valid task", date: "2026-12-01", [field]: value });
    assert.equal(invalidField.status, 400, `${field} should be rejected`);
  }

  const nonStringDescription = await agent
    .post("/api/todo")
    .send({ task: "Valid task", date: "2026-12-01", description: 5 });
  assert.equal(nonStringDescription.status, 400);

  const created = await agent
    .post("/api/todo")
    .send({ task: "Valid task", date: "2026-12-01" });
  const updateWithoutDate = await agent
    .put(`/api/todo/${created.body.data._id}`)
    .send({ task: "Updated without a date" });
  assert.equal(updateWithoutDate.status, 200);

  const validDateTimeUpdate = await agent
    .put(`/api/todo/${created.body.data._id}`)
    .send({ date: "2026-12-21T10:15:00Z" });
  assert.equal(validDateTimeUpdate.status, 200);
  assert.equal(
    new Date(validDateTimeUpdate.body.data.date).toISOString(),
    "2026-12-21T10:15:00.000Z",
  );

  const invalidUpdate = await agent
    .put(`/api/todo/${created.body.data._id}`)
    .send({ task: "Updated task", date: "2026-02-30T00:00:00Z" });
  assert.equal(invalidUpdate.status, 400);
  assert.equal(invalidUpdate.body.message, "A valid date is required.");

  const emptyDateUpdate = await agent
    .put(`/api/todo/${created.body.data._id}`)
    .send({ date: " " });
  assert.equal(emptyDateUpdate.status, 400);

  const invalidStatusUpdate = await agent
    .put(`/api/todo/${created.body.data._id}`)
    .send({ status: "Blocked" });
  assert.equal(invalidStatusUpdate.status, 400);
});

test("logout clears the cookie and revokes the copied token", async () => {
  users = [];
  todos = [];
  const agent = request.agent(app);
  await register(agent);

  const legacyToken = jwt.sign(
    {},
    process.env.JWT_SECRET,
    { subject: users[0]._id.toString(), expiresIn: "1h" }
  );
  const legacyLogout = await request(app)
    .post("/api/auth/logout")
    .set("Cookie", `auth_token=${legacyToken}`)
    .send({});
  assert.equal(legacyLogout.status, 200);

  const legacyReplay = await request(app)
    .get("/api/auth/me")
    .set("Cookie", `auth_token=${legacyToken}`);
  assert.equal(legacyReplay.status, 401);

  const newSession = request.agent(app);
  const newLogin = await newSession
    .post("/api/auth/login")
    .send({ email: "test@example.com", password: "secure-password-123" });
  assert.equal(newLogin.status, 200);
  const newAuthCookie = newLogin.headers["set-cookie"][0].split(";")[0];

  const response = await newSession.post("/api/auth/logout").send({});
  assert.equal(response.status, 200);
  assert.match(response.headers["set-cookie"][0], /auth_token=;/);

  const replayedToken = await request(app)
    .get("/api/auth/me")
    .set("Cookie", newAuthCookie);
  assert.equal(replayedToken.status, 401);
});
