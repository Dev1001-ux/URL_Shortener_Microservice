require('dotenv').config();
const mongoose = require('mongoose');
const express = require('express');
const cors = require('cors');
const dns = require('dns');
const bodyParser = require('body-parser');

// DB connection
mongoose.connect(process.env.MONGO_URI, { 
  useNewUrlParser: true, 
  useUnifiedTopology: true 
});

const app = express();

// Basic Configuration
const port = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.urlencoded({ extended: false }));
app.use('/public', express.static(`${process.cwd()}/public`));

app.get('/', function(req, res) {
  res.sendFile(process.cwd() + '/views/index.html');
});

app.get('/api/hello', function(req, res) {
  res.json({ greeting: 'hello API' });
});

// MongoDB schema
const urlSchema = new mongoose.Schema({
  original_url: String,
  short_url: Number
});

const Url = mongoose.model('Url', urlSchema);

// POST endpoint
app.post('/api/shorturl', async (req, res) => {
  const original_url = req.body.url;

  // 1. Check protocol
  if (!/^https?:\/\//i.test(original_url)) {
    return res.json({ error: 'invalid url' });
  }

  let hostname;
  try {
    hostname = new URL(original_url).hostname;
  } catch (err) {
    return res.json({ error: 'invalid url' });
  }

  // 2. DNS check
  dns.lookup(hostname, async (err) => {
    if (err) return res.json({ error: 'invalid url' });

    try {
      // Check if URL already exists
      let found = await Url.findOne({ original_url });
      if (found) {
        return res.json({
          original_url: found.original_url,
          short_url: found.short_url
        });
      }

      // Otherwise create new with incremental short_url
      const count = await Url.countDocuments({});
      let newUrl = new Url({ original_url, short_url: count + 1 });
      await newUrl.save();

      res.json({
        original_url: newUrl.original_url,
        short_url: newUrl.short_url
      });

    } catch (dbErr) {
      res.json({ error: 'Server error' });
    }
  });
});

// GET redirect
app.get('/api/shorturl/:id', async (req, res) => {
  const id = Number(req.params.id);

  try {
    const foundUrl = await Url.findOne({ short_url: id });
    if (!foundUrl) return res.json({ error: 'No short URL found' });

    res.redirect(foundUrl.original_url);

  } catch (err) {
    res.json({ error: 'Server error' });
  }
});

// Listen
app.listen(port, function() {
  console.log(`Listening on port ${port}`);
});
