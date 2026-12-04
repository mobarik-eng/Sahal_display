# SAHAN DISPLAY AND ALL ACCIESORS — POS & Shop Management System

Nidaamka Iibka (POS) iyo Maamulka Dukaanka **SAHAN DISPLAY AND ALL ACCIESORS**, oo ku dhisan React + Vite + Tailwind CSS + Express + MongoDB, loona diyaariyay GitHub iyo Vercel.

## Astaamaha Muhiimka ah
- **Admin Forget Password (Phone Number)**: Kaliya Maamulaha (`admin`) ayaa adeegsan kara *"Ma ilowday furaha? (Admin)"* bogga soo galidda, isagoo gelinaya lambarka taleefanka uu ku diiwaangashan yahay kadibna si toos ah nidaamka u furanaya.
- **Red Theme & Branding**: Naqshad casaan (Red) ah oo leh magaca **SAHAN DISPLAY AND ALL ACCIESORS**.
- **MongoDB API & Database**: Dhammaan xogta (alaabta, iibka, deymaha, shaqaalaha, sawirrada la soo geliyo, iwm) waxay ku shaqaysaa MongoDB (`mongodb` driver).
- **Vercel Serverless Ready**: Waxaa diyaarsan `api/index.js` iyo `vercel.json`.

---

## 1. Diyaarinta MongoDB Atlas
1. Samee akoon bilaash ah oo **MongoDB Atlas** ah (https://www.mongodb.com/atlas) kuna abuur Cluster.
2. Qaybta **Network Access**, ku dar `0.0.0.0/0` si Vercel iyo kombiyuutarkaagu ula xiriiri karaan.
3. Qaybta **Database Access**, abuur user & password kadibna qaado **Connection String** (`MONGODB_URI`).
4. Ku dar `.env` (kombiyuutarkaaga):
   ```env
   MONGODB_URI=mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   MONGODB_DB_NAME=sahan_pos
   PORT=3001
   ```
5. *(Ikhtiyaari)* Haddii aad hore xog ugu haysatay SQLite (`data/electronics_pos.db`), u rar MongoDB adigoo adeegsanaya:
   ```bash
   npm run migrate:mongo
   ```

## 2. Ku Shaqaynta Maxalliga ah (Local Development)
```bash
npm install
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:3001`
- Akoonnada bilowga ah:
  - **Admin**: `admin` / `admin123` (Taleefanka diiwaangashan: `0615112233`)
  - **Seller**: `iibiye` / `123456`

## 3. Ku Diridda GitHub
```bash
git add .
git commit -m "SAHAN DISPLAY AND ALL ACCIESORS - MongoDB & Vercel ready"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<REPO>.git
git push -u origin main
```

## 4. Ku Daabacidda Vercel
1. Gal [Vercel](https://vercel.com) -> **Add New Project** -> Dooro repository-gaaga GitHub.
2. Qaybta **Environment Variables**, ku dar:
   - `MONGODB_URI` = Connection string-kaaga MongoDB Atlas
   - `MONGODB_DB_NAME` = `sahan_pos`
3. Guji **Deploy** — Vercel wuxuu si toos ah u dhisayaa frontend-ka (`npm run build`) wuxuuna `/api/*` u weecinayaa `api/index.js`.
