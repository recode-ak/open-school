import { OpenSchoolAgentManifest, OpenSchoolAppDef } from '@o-scl/domain';
import { AgentProvider } from 'dmg-core/agent';
import type { GraphApp } from 'dmg-core/graph';
import { OpenSchoolBotGraph } from '../runners/bot/src/ui/open-school-bot.graph';

/** Вход команды `dmg-core graph` (D-96) и конфига проверок (D-97): домен, агент и UI платформы. */
export const OpenSchoolGraph: GraphApp = {
  def: OpenSchoolAppDef,
  providers: [
    ...OpenSchoolBotGraph.providers(),
    new AgentProvider(OpenSchoolAppDef, OpenSchoolAgentManifest),
  ],
};

export default OpenSchoolGraph;
