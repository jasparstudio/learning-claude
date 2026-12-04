# Learning Claude: static files served by nginx (Coolify, Dockerfile build pack)
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html app.js app.css daylight.css robots.txt /usr/share/nginx/html/
EXPOSE 80
