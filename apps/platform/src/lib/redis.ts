// Old names kept so call sites did not change when ioredis was replaced by ~/lib/cache.
export {
  cacheAvailable as isRedisAvailable,
  cacheClear as flushAllRedisKeys,
  cacheDel as redisDel,
  cacheGet as redisGet,
  cacheSet as redisSet,
} from "./cache";
