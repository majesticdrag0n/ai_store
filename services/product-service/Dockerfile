FROM node:20-alpine
WORKDIR /app

# Copy shared module
COPY shared/ /app/shared/
WORKDIR /app/shared
RUN npm install --production

# Copy service
WORKDIR /app/services/product-service
COPY services/product-service/package*.json ./
RUN npm install --production
COPY services/product-service/ .

EXPOSE 3002
CMD ["node", "server.js"]
