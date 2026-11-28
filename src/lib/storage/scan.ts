import "server-only";
import net from "node:net";
import { AppError } from "../errors";

/**
 * Malware scanning for uploads (requirement 10.4).
 *
 * Always: rejects the EICAR test signature (lets you verify the pipeline end to end).
 * With CLAMAV_HOST (and optional CLAMAV_PORT, default 3310): every file is streamed to a
 * ClamAV daemon using the INSTREAM protocol, and infected files are rejected. If the daemon is
 * configured but unreachable, the upload fails (fail closed) rather than storing an unscanned file.
 */
const EICAR = "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*";

export async function scanForMalware(data: Buffer, filename: string) {
  if (data.includes(Buffer.from(EICAR, "latin1"))) throw new AppError(`"${filename}" was blocked by the malware scanner`);
  const host = process.env.CLAMAV_HOST;
  if (!host) return { scanner: "signature" as const };
  const verdict = await clamdInstream(host, Number(process.env.CLAMAV_PORT ?? 3310), data);
  if (/FOUND/.test(verdict)) throw new AppError(`"${filename}" was blocked by the malware scanner`);
  if (!/OK/.test(verdict)) throw new AppError("The file couldn't be scanned. Please try again later.");
  return { scanner: "clamav" as const };
}

function clamdInstream(host: string, port: number, data: Buffer) {
  return new Promise<string>((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    let reply = "";
    socket.setTimeout(30_000, () => { socket.destroy(); reject(new AppError("The malware scanner timed out. Please try again.")); });
    socket.on("error", () => reject(new AppError("The malware scanner is unavailable. Please try again later.")));
    socket.on("data", (d) => (reply += d.toString()));
    socket.on("end", () => resolve(reply.replace(/\0/g, "").trim()));
    socket.on("connect", () => {
      socket.write("zINSTREAM\0");
      for (let i = 0; i < data.length; i += 64 * 1024) {
        const chunk = data.subarray(i, i + 64 * 1024);
        const size = Buffer.alloc(4);
        size.writeUInt32BE(chunk.length);
        socket.write(size);
        socket.write(chunk);
      }
      socket.end(Buffer.alloc(4)); // zero-length chunk terminates the stream
    });
  });
}
