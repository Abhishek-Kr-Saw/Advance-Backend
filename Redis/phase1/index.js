import express from 'express'
import dotenv from 'dotenv'
import connectDB from './lib/db.js'
import User from './model/user.model.js'
import Redis from 'ioredis'
import crypto from 'crypto'
import { rateLimitter } from './middlewares/ratelimit.js'
import sendEmail from './lib/sendEmail.js'
import { emailQueue } from './queue.js'
dotenv.config()

const port = process.env.PORT || 5000

const app = express()

export const redis = new Redis(process.env.REDIS_URI)


app.use(express.json())

app.get('/', (req,res) => {
    return res.status(200).json({
        'message':"Hello from Redis phase 1"
    })
})


app.post('/create', async (req,res) => {
    const {name,email,password} = req.body

    await redis.del("user:all")
    const user = await User.create({
        name,email,password
    })

    await emailQueue.add("send-email",{email})

    return res.json(user)
})

app.get('/get',rateLimitter, async (req,res) => { 
    const user = await User.find({})
    return res.json(user)
})

// API Caching
app.get('/get-with-redis', async (req, res) => {

    // 1. Check Redis
    const cached = await redis.get("user:all");

    if (cached) {
        return res.json(JSON.parse(cached));
    }

    // 2. Cache miss → Fetch from MongoDB
    const users = await User.find({});

    // 3. Store in Redis
    await redis.set("user:all", JSON.stringify(users),"EX",60);

    // 4. Return users
    return res.json(users);
});





// OTP Caching
app.post('/send-otp', async(req,res) => {
    const {email} = req.body

    const otp = crypto.randomInt(100000, 1000000).toString();
    await redis.set(`otp:${email}`,otp,"EX",60)

    return res.json({otp})
})


app.post('/verify-otp',async (req,res) => {
    const {email,otp} = req.body

    const cachedOtp = await redis.get(`otp:${email}`)
    if (!cachedOtp){
        return res.status(400).json({
            "message":"Invalid OTP or OTP has been expired"
        })
    }

    if(cachedOtp != otp){
        return res.status(400).json({
            "message":"Incorrect otp"
        })
    }
    await redis.del(`otp:${email}`)
    return res.json({"message":"OTP verified"})

})




app.listen(port, () =>{
    connectDB()
    console.log(`Server is running on ${port}`)
})

