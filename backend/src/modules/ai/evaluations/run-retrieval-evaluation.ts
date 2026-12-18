import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AiModule } from '../ai.module';
import { AiService } from '../ai.service';
import { SupabaseModule } from '../../supabase/supabase.module';
import { retrievalEvaluationCases } from './retrieval-evaluation.cases';
import { calculateRetrievalMetrics } from './retrieval-metrics';
import type { RetrievalMetrics } from './retrieval-evaluation.types';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), SupabaseModule, AiModule],
})
class RetrievalEvaluationModule {}

const k = 3;
const strategies = ['lexical', 'semantic', 'hybrid'] as const;
type Strategy = (typeof strategies)[number];

function mean(values: number[]): number {
  return values.length === 0
    ? 0
    : values.reduce((total, value) => total + value, 0) / values.length;
}

async function runRetrievalEvaluation(): Promise<void> {
  if (retrievalEvaluationCases.length === 0) {
    throw new Error('Add at least one retrieval evaluation case first.');
  }

  const app = await NestFactory.createApplicationContext(
    RetrievalEvaluationModule,
    { logger: false },
  );

  try {
    const aiService = app.get(AiService);
    const metricsByStrategy: Record<Strategy, RetrievalMetrics[]> = {
      lexical: [],
      semantic: [],
      hybrid: [],
    };
    const caseResults: Record<string, unknown>[] = [];

    for (const evaluationCase of retrievalEvaluationCases) {
      const result = await aiService.searchHybridProducts(
        evaluationCase.query,
        evaluationCase.category,
      );
      const rankedIds: Record<Strategy, string[]> = {
        lexical: result.lexicalCandidates.map((product) => product.id),
        semantic: result.semanticCandidates.map((product) => product.id),
        hybrid: result.products.map((product) => product.id),
      };
      const caseStrategies: Record<string, unknown> = {};

      for (const strategy of strategies) {
        const metrics = calculateRetrievalMetrics(
          rankedIds[strategy],
          evaluationCase.relevantProductIds,
          k,
        );
        metricsByStrategy[strategy].push(metrics);
        caseStrategies[strategy] = {
          rankedProductIds: rankedIds[strategy],
          metrics,
        };
      }

      caseResults.push({
        caseId: evaluationCase.id,
        query: evaluationCase.query,
        relevantProductIds: evaluationCase.relevantProductIds,
        strategies: caseStrategies,
      });
    }

    const averages = Object.fromEntries(
      strategies.map((strategy) => {
        const metrics = metricsByStrategy[strategy];
        return [
          strategy,
          {
            precisionAtK: mean(metrics.map((item) => item.precisionAtK)),
            recallAtK: mean(metrics.map((item) => item.recallAtK)),
            meanReciprocalRank: mean(
              metrics.map((item) => item.reciprocalRank),
            ),
          },
        ];
      }),
    );

    console.log(
      JSON.stringify(
        {
          k,
          caseCount: retrievalEvaluationCases.length,
          cases: caseResults,
          averages,
        },
        null,
        2,
      ),
    );
  } finally {
    await app.close();
  }
}

void runRetrievalEvaluation().catch((error: unknown) => {
  console.error('Retrieval evaluation failed:', error);
  process.exitCode = 1;
});
