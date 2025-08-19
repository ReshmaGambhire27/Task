const express = require('express')
const app = express()
const PORT = "3000"
const HOST = "127.0.0.1"
const fs = require("fs")

// ***********************************
// DB Connection
const mongoose = require("mongoose")
const conn = require("./config/db")
conn()

// ***********************************
// Multer for file upload
const multer = require("multer")
const storage = multer.diskStorage({
    destination: "public/uploads/",
    filename: (req, file, cb) => {
        cb(null, Date.now() + "_" + file.originalname)
    }
})
const upload = multer({ storage: storage })

// ***********************************
const users = require('./models/users')
const bcrypt = require('bcrypt')

// middleware 
app.use(express.static('public/'))
app.use(express.urlencoded({ extended: true }))
app.use(express.json())

// ********************************

app.get('/', (req, res) => {
    res.render('login.ejs')
})

// ✅ FIXED LOGIN ROUTE
app.post('/login', async (req, res) => {
    try {
        const user = await users.findOne({ userEmail: req.body.userEmail });

        if (!user) {
            return res.send(`
                <script>
                alert('User not found');
                window.location.href='/';
                </script>
            `);
        }

        const validPassword = await bcrypt.compare(req.body.userPassword, user.userPassword);

        if (!validPassword) {
            return res.send(`
                <script>
                alert('Password Incorrect');
                window.location.href='/';
                </script>
            `);
        }

        // ✅ Both checks passed
        return res.redirect('/dashboard');

    } catch (error) {
        console.log("Failed to fetch data");
        console.log(error);
        return res.status(500).send("Something went wrong");
    }
})

// ********************************
app.get('/signup', (req, res) => {
    res.render('signup.ejs')
})

app.post('/signup', upload.single("userProfile"), async (req, res) => {
    try {
        req.body.userPassword = await bcrypt.hash(req.body.userPassword, 10)

        const reqData = {
            userName: req.body.userName,
            userEmail: req.body.userEmail,
            userPhone: req.body.userPhone,
            userPassword: req.body.userPassword,
            userAge: req.body.userAge,
            userProfile: req.file ? req.file.filename : ""
        }

        const userData = new users(reqData)
        await userData.save()
        console.log("User Data Inserted")

        return res.send(`
            <script>
            alert('Profile created successfully');
            window.location.href='/';
            </script>
        `)

    } catch (error) {
        console.log("User data not inserted")
        console.log(error)
        return res.status(500).send("Error while creating user")
    }
})

// ********************************
app.get('/dashboard', async (req, res) => {
    try {
        const userData = await users.find()
        res.render('dashborad.ejs', { userData })
    } catch (error) {
        console.log("Failed to fetch data")
        console.log(error)
        res.status(500).send("Error loading dashboard")
    }
})

// ********************************
app.get('/update/:id', async (req, res) => {
    const id = req.params.id;
    try {
        const result = await users.findById(id);
        if (!result) {
            return res.status(404).send("User not found");
        }
        res.render('updatePage.ejs', { data: result });
    } catch (err) {
        console.log("Error fetching user:", err);
        res.status(500).send("Error fetching user details");
    }
})

app.post('/updateform/:id', upload.single("userProfile"), async (req, res) => {
    const id = req.params.id;

    try {
        const existingUser = await users.findById(id);
        if (!existingUser) {
            return res.status(404).send("User not found");
        }

        const userData = {
            userName: req.body.userName,
            userEmail: req.body.userEmail,
            userPhone: req.body.userPhone,
            userAge: req.body.userAge,
        };

        // ✅ Handle password
        if (req.body.userPassword && req.body.userPassword.trim() !== "") {
            userData.userPassword = await bcrypt.hash(req.body.userPassword, 10);
        } else {
            userData.userPassword = existingUser.userPassword; // keep old password
        }

        // ✅ Handle profile image
        if (req.file) {
            userData.userProfile = req.file.filename;

            if (existingUser.userProfile) {
                const path = "public/uploads/" + existingUser.userProfile;
                fs.unlink(path, (err) => {
                    if (err) {
                        console.log("Old image delete error:", err);
                    }
                });
            }
        }

        await users.findByIdAndUpdate(id, userData);
        return res.redirect('/dashboard');

    } catch (error) {
        console.log("Update error:", error);
        return res.redirect('/dashboard');
    }
})

// ********************************
app.get('/deletedata/:id', async (req, res) => {
    try {
        const id = req.params.id
        const data = await users.findById(id)

        if (data && data.userProfile) {
            const path = "public/uploads/" + data.userProfile;
            fs.unlink(path, (err) => {
                if (err) {
                    console.log("Error deleting old image:", err);
                }
            })
        }

        await users.findByIdAndDelete(id)
        return res.redirect('/dashboard')

    } catch (err) {
        console.log("Error deleting user:", err)
        return res.status(500).send("Error deleting user")
    }
})

// ********************************
app
