FROM node:24-bookworm-slim AS builder

WORKDIR /app

COPY package.json package-lock.json ./

RUN node -v && npm -v

RUN npm ci --include=dev --include=optional

COPY . .

ARG VITE_API_URL
ARG VITE_USE_MOCK_API
ARG VITE_GOOGLE_CLIENT_ID
# true only on the glyfaapp.com site: lets search engines in (robots.txt, sitemap)
ARG ALLOW_INDEXING

ENV VITE_API_URL=${VITE_API_URL}
ENV VITE_USE_MOCK_API=${VITE_USE_MOCK_API}
ENV VITE_GOOGLE_CLIENT_ID=${VITE_GOOGLE_CLIENT_ID}
ENV ALLOW_INDEXING=${ALLOW_INDEXING}

RUN npm run build

FROM nginx:alpine

COPY --from=builder /app/dist /usr/share/nginx/html

COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]