import { FullWorldCommand } from './full-world/full-world-command';

process.exit(await new FullWorldCommand(process.argv.slice(2)).run());
