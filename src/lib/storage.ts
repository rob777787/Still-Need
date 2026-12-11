import { mkdir, readFile, writeFile, rename, unlink } from "node:fs/promises";
import path from "node:path";
import { randomToken } from "./crypto";
import { env } from "./env";
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";

/**
 * Private file storage. Keys are random and carry no client data.
 * Local disk in development (outside /public), S3-compatible in production.
 */
export interface Storage {
  put(key: string, data: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
}

export function newStorageKey(): string {
  return randomToken(24);
}

function assertKey(key: string) {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(key)) throw new Error("bad storage key");
}

class LocalStorage implements Storage {
  constructor(private root: string) {}
  private p(key: string) {
    assertKey(key);
    return path.join(path.resolve(this.root), key.slice(0, 2), key);
  }
  async put(key: string, data: Buffer) {
    const file = this.p(key);
    await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
    const tmp = file + ".tmp";
    await writeFile(tmp, data, { mode: 0o600 });
    await rename(tmp, file); // the file only "exists" once fully written
  }
  async get(key: string) {
    return readFile(this.p(key));
  }
  async remove(key: string) {
    await unlink(this.p(key)).catch(() => {});
  }
}

class S3Storage implements Storage {
  private client = new S3Client({
    region: process.env.S3_REGION ?? "auto",
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "1",
    credentials: process.env.S3_ACCESS_KEY_ID
      ? { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "" }
      : undefined,
  });
  private bucket = process.env.S3_BUCKET ?? "";
  async put(key: string, data: Buffer, contentType: string) {
    assertKey(key);
    await this.client.send(
      new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: data, ContentType: contentType, ServerSideEncryption: process.env.S3_SSE === "1" ? "AES256" : undefined }),
    );
  }
  async get(key: string) {
    assertKey(key);
    const out = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    return Buffer.from(await out.Body!.transformToByteArray());
  }
  async remove(key: string) {
    assertKey(key);
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }
}

let instance: Storage | null = null;
export function storage(): Storage {
  if (!instance) instance = env.storageDriver() === "s3" ? new S3Storage() : new LocalStorage(env.storageDir());
  return instance;
}
