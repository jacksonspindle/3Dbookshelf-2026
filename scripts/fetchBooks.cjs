const https = require('https');

// Function to fetch JSON from URL
function fetchJSON(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

// Generate a random color for books without covers
function randomColor() {
  const colors = ['#8B4513', '#A0522D', '#6B4423', '#8B0000', '#006400', '#00008B', '#4B0082', '#2F4F4F', '#8B008B', '#FF8C00'];
  return colors[Math.floor(Math.random() * colors.length)];
}

// Fetch work details to get description
async function fetchWorkDescription(workKey) {
  try {
    const url = `https://openlibrary.org${workKey}.json`;
    const data = await fetchJSON(url);
    if (data.description) {
      // Description can be a string or an object with a 'value' property
      return typeof data.description === 'string' ? data.description : data.description.value || '';
    }
    return '';
  } catch (e) {
    return '';
  }
}

// Add delay to avoid rate limiting
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchBooks() {
  const searches = [
    'harry+potter',
    'lord+of+the+rings',
    'stephen+king',
    'agatha+christie',
    'jane+austen',
    'charles+dickens',
    'ernest+hemingway',
    'mark+twain',
    'science+fiction+classics',
    'mystery+bestseller'
  ];

  const allBooks = [];
  let idCounter = 1;

  for (const query of searches) {
    try {
      const url = `https://openlibrary.org/search.json?q=${query}&limit=8`;
      console.error(`Fetching: ${query}...`);
      const data = await fetchJSON(url);

      for (const doc of data.docs.slice(0, 8)) {
        if (doc.cover_i && doc.title && doc.author_name) {
          const coverId = doc.cover_i;

          // Fetch description from work details
          let description = '';
          if (doc.key) {
            console.error(`  Getting description for: ${doc.title.substring(0, 30)}...`);
            description = await fetchWorkDescription(doc.key);
            await delay(100); // Small delay to avoid rate limiting
          }

          // Truncate description if too long
          if (description.length > 500) {
            description = description.substring(0, 497) + '...';
          }

          const book = {
            id: `book-${idCounter++}-${Math.random().toString(36).substr(2, 9)}`,
            title: doc.title,
            author: doc.author_name[0] || 'Unknown Author',
            pageCount: doc.number_of_pages_median || Math.floor(Math.random() * 400) + 150,
            description: description,
            coverImage: `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`,
            spineImage: null,
            backImage: null,
            coverWidth: 300,
            coverHeight: 450,
            color: randomColor(),
            createdAt: new Date().toISOString()
          };
          allBooks.push(book);
        }
      }
    } catch (e) {
      console.error(`Error fetching ${query}: ${e.message}`);
    }
  }

  // Create the localStorage format
  const storageData = {
    state: {
      books: allBooks
    },
    version: 0
  };

  console.error(`\nFetched ${allBooks.length} books total\n`);
  console.log(JSON.stringify(storageData));
}

fetchBooks();
