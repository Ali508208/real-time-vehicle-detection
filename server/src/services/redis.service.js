// src/services/redis.service.js
const { createClient } = require("redis");
const logger = require("../utils/logger");

let client;

const connect = async () => {
  const url = process.env.REDIS_URL || "redis://localhost:6379";
  client = createClient({ url });

  client.on("error", (err) => logger.error(`Redis error: ${err.message}`));
  client.on("connect", () => logger.info("Redis connected"));

  await client.connect();
  return client;
};

const get = (key) => client?.get(key) ?? null;
const set = (key, val) => client?.set(key, val);
const incr = (key) => client?.incr(key);
const expire = (key, secs) => client?.expire(key, secs);
const lpush = (key, val) => client?.lPush(key, val);
const ltrim = (key, s, e) => client?.lTrim(key, s, e);
const lrange = (key, s, e) => client?.lRange(key, s, e) ?? [];
const del = (key) => client?.del(key);

module.exports = { connect, get, set, incr, expire, lpush, ltrim, lrange, del };
