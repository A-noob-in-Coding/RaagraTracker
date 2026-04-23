    express = require('express');
    require('dotenv').config();
    const {connectDB} = require('./config/db')



    connectDB();
    app = express();


    app.get('/', (req, res) =>{
        res.send("This is root!")
    });


    app.listen(process.env.PORT)

    console.log(`app is listening on ${process.env.PORT}`)

