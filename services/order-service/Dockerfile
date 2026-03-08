FROM node:20-alpine
WORKDIR /app

# Copy shared module
COPY shared/ /app/shared/
WORKDIR /app/shared
RUN npm install --production

# Copy service
WORKDIR /app/services/order-service
COPY services/order-service/package*.json ./
RUN npm install --production
COPY services/order-service/ .

EXPOSE 3003
CMD ["node", "server.js"]
