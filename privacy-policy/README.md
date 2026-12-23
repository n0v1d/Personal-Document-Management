# Privacy policy page

```bash
docker compose up -d --build   # or: docker-compose up -d --build
```

The page is then at `http://your-server:8085`. Set `PORT` to use another port.

Google Play needs a public address that anyone can open, so put it behind your domain with HTTPS
(a reverse proxy or a tunnel) and enter that `https://` link in Play Console. A home network address
will not work.

After editing `index.html`, run the command again.
