FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
COPY backend/package*.json backend/
RUN npm install --workspace backend --omit=dev
COPY backend backend
EXPOSE 4000
CMD ["npm", "--workspace", "backend", "run", "start"]
