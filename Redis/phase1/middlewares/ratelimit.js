import crypto from "crypto"
import { redis } from "../index.js"

export const rateLimitter = async (req,res,next) => {

    const ip = req.ip
    const key = `rate_limit:${ip}`

    const requests = await redis.incr(key)

    if(requests == 1){
        await redis.expire(key,60)
    }

    if(requests > 5){
        return res.status(429).json({
            "message":"Too many requests"
        })
    }

    next()

}

// Sliding Window Log (Redis Sorted Set)
export const slidingWindowRateLimitter = async (req, res, next) => {
    const ip = req.ip
    const key = `sliding_rate_limit:${ip}`
    const now = Date.now()
    const windowMs = 60 * 1000
    const windowStart = now - windowMs
    const limit = 5
    const member = `${now}-${crypto.randomUUID()}`

    const results = await redis
        .multi()
        .zremrangebyscore(key, 0, windowStart)
        .zadd(key, now, member)
        .zcard(key)
        .expire(key, 60)
        .exec()

    const requestCount = results[2][1]

    if (requestCount > limit) {
        await redis.zrem(key, member)
        return res.status(429).json({
            "message": "Too many requests"
        })
    }

    next()
}