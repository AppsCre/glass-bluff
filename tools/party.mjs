import {serve} from '../apps/rooms/index.ts'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
const {server}=serve()
server.listen(0,'127.0.0.1')
await once(server,'listening')
const run=spawn(process.execPath,['tools/manor.cjs','party'],{env:{...process.env,SALON_URL:'http://127.0.0.1:'+server.address().port+'/'},stdio:'inherit'})
const [exit]=await once(run,'exit')
server.close()
process.exitCode=exit??1
