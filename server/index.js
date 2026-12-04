import app from './app.js';
import { initDatabase } from './db.js';

const PORT = process.env.PORT || 3001;

initDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server-ka SAHAN DISPLAY AND ALL ACCIESORS wuxuu ka shaqaynayaa http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize database:', err);
    process.exit(1);
  });
