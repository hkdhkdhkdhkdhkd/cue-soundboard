import dgram from 'node:dgram'
import type { Socket } from 'node:dgram'
import type { OscMessagePayload } from '../shared/types'

function readPaddedString(buffer: Buffer, offset: number): [string, number] {
  const end = buffer.indexOf(0, offset)
  if (end < 0) throw new Error('Malformed OSC string')
  const value = buffer.toString('utf8', offset, end)
  let next = end + 1
  while (next % 4 !== 0) next += 1
  return [value, next]
}

export function parseOsc(buffer: Buffer): OscMessagePayload | null {
  try {
    if (buffer.length === 0) return null
    // OSC bundles are intentionally ignored; only single messages are handled.
    if (buffer.toString('ascii', 0, 8) === '#bundle\0') return null

    let offset = 0
    const [address, afterAddress] = readPaddedString(buffer, offset)
    offset = afterAddress
    if (!address.startsWith('/')) return null
    if (offset >= buffer.length) return { address, args: [] }

    const [tags, afterTags] = readPaddedString(buffer, offset)
    offset = afterTags
    if (!tags.startsWith(',')) return { address, args: [] }

    const args: (string | number)[] = []
    for (const tag of tags.slice(1)) {
      if (tag === 'i') {
        args.push(buffer.readInt32BE(offset))
        offset += 4
      } else if (tag === 'f') {
        args.push(buffer.readFloatBE(offset))
        offset += 4
      } else if (tag === 'd') {
        args.push(buffer.readDoubleBE(offset))
        offset += 8
      } else if (tag === 's') {
        const [value, next] = readPaddedString(buffer, offset)
        args.push(value)
        offset = next
      } else if (tag === 'T') {
        args.push(1)
      } else if (tag === 'F') {
        args.push(0)
      } else if (tag === 'N') {
        args.push(0)
      } else {
        break
      }
    }
    return { address, args }
  } catch {
    return null
  }
}

export class OscServer {
  private socket: Socket | null = null

  async start(
    port: number,
    onMessage: (payload: OscMessagePayload) => void,
    onError: (message: string) => void
  ): Promise<{ ok: boolean; error?: string }> {
    this.stop()

    return new Promise((resolve) => {
      const socket = dgram.createSocket('udp4')
      this.socket = socket
      let settled = false

      socket.on('error', (error) => {
        onError(error.message)
        if (!settled) {
          settled = true
          this.stop()
          resolve({ ok: false, error: error.message })
        }
      })

      socket.on('message', (message) => {
        const parsed = parseOsc(message)
        if (parsed) onMessage(parsed)
      })

      socket.bind(port, '127.0.0.1', () => {
        if (settled) return
        settled = true
        resolve({ ok: true })
      })
    })
  }

  stop(): void {
    if (!this.socket) return
    try {
      this.socket.close()
    } catch {
      // Socket was already closed.
    }
    this.socket = null
  }
}