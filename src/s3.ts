import { S3Client } from "@aws-sdk/client-s3";
import { env } from "cloudflare:workers";

export const makeS3 = () =>
  new S3Client({
    region: "eu-central-003",
    endpoint: "https://s3.eu-central-003.backblazeb2.com",
    credentials: {
      accessKeyId: env.B2_KEY_ID,
      secretAccessKey: env.B2_APPLICATION_KEY,
    },
  });
