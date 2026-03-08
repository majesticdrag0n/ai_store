FROM node:20-alpine
WORKDIR /app

# Copy shared module
COPY shared/ /app/shared/
WORKDIR /app/shared
RUN npm install --production

# Copy service
WORKDIR /app/services/simulator-service
COPY services/simulator-service/package*.json ./
RUN npm install --production
COPY services/simulator-service/ .

EXPOSE 3004
CMD ["node", "server.js"]
