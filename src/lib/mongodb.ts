import { MongoClient, type Db } from 'mongodb'

let client: MongoClient | null = null
let clientPromise: Promise<MongoClient> | null = null

function getMongoConfig() {
  // In build hooks, use process.env; in runtime, use import.meta.env
  const mongoUri = process.env.MONGODB_URI || import.meta.env.MONGODB_URI
  const mongoDbName = process.env.MONGODB_DB_NAME || import.meta.env.MONGODB_DB_NAME || 'blog'
  
  if (!mongoUri) {
    throw new Error('Please define the MONGODB_URI environment variable inside .env')
  }
  return {
    uri: mongoUri,
    dbName: mongoDbName,
  }
}

function initializeClient() {
  if (clientPromise) {
    return clientPromise
  }

  const { uri } = getMongoConfig()

  // Check if we're in production (works in both build hooks and runtime)
  const isProd = process.env.NODE_ENV === 'production' || import.meta.env.PROD
  if (isProd) {
    // In production, use a global variable to preserve the client across module reloads
    // This prevents creating multiple connections during hot reloads
    const globalWithMongo = globalThis as typeof globalThis & {
      _mongoClientPromise?: Promise<MongoClient>
    }

    if (!globalWithMongo._mongoClientPromise) {
      client = new MongoClient(uri)
      globalWithMongo._mongoClientPromise = client.connect()
    }
    clientPromise = globalWithMongo._mongoClientPromise
  } else {
    // In development, create a new client for each module reload
    client = new MongoClient(uri)
    clientPromise = client.connect()
  }

  return clientPromise
}

export async function getDatabase(): Promise<Db> {
  const promise = initializeClient()
  const client = await promise
  if (!client) {
    throw new Error('MongoDB client not initialized')
  }
  const { dbName } = getMongoConfig()
  return client.db(dbName)
}

export { clientPromise }

