import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AiModule } from '../ai.module';
import { AiService } from '../ai.service';
import { SupabaseModule } from '../../supabase/supabase.module';
import { ragEvaluationCases } from './rag-evaluation.cases';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), SupabaseModule, AiModule],
})
class RagEvaluationModule {}

const k = 5;

type RagEvaluationResult = {
  caseId: string;
  query: string;
  expectedSection: string;
  answerability: string;
  expectedAnswerBehavior: string;
  mustNotClaim: string[];
  expectedRank: number | null;
  hitAtK: boolean;
  reciprocalRank: number;
  expectedSourceCited: boolean;
  answer: string;
  sources: {
    label: string;
    section: string;
    document: string;
    effectivePolicy: boolean;
    similarity: number;
  }[];
};

/** Runs answer and retrieval checks for the manually judged RAG cases. */
async function runRagRetrievalEvaluation(): Promise<void> {
  if (ragEvaluationCases.length === 0) {
    throw new Error('Add at least one RAG evaluation case first.');
  }

  const app = await NestFactory.createApplicationContext(RagEvaluationModule, {
    logger: false,
  });

  try {
    const aiService = app.get(AiService);
    const results: RagEvaluationResult[] = [];

    for (const evaluationCase of ragEvaluationCases) {
      const result = await aiService.answerKnowledgeQuestion(
        evaluationCase.query,
        evaluationCase.topic,
        false,
        k,
      );
      const expectedIndex = result.sources.findIndex(
        (source) => source.sectionTitle === evaluationCase.expectedSection,
      );
      const expectedRank = expectedIndex === -1 ? null : expectedIndex + 1;
      const expectedLabel = expectedRank === null ? null : `S${expectedRank}`;
      const expectedSourceCited =
        expectedLabel !== null &&
        [...result.answer.matchAll(/\[([^\]]+)\]/g)].some(([, citationList]) =>
          citationList.split(',').some((label) => label.trim() === expectedLabel),
        );

      results.push({
        caseId: evaluationCase.id,
        query: evaluationCase.query,
        expectedSection: evaluationCase.expectedSection,
        answerability: evaluationCase.answerability,
        expectedAnswerBehavior: evaluationCase.expectedAnswerBehavior,
        mustNotClaim: evaluationCase.mustNotClaim,
        expectedRank,
        hitAtK: expectedRank !== null,
        reciprocalRank: expectedRank === null ? 0 : 1 / expectedRank,
        expectedSourceCited,
        answer: result.answer,
        sources: result.sources.map((source) => ({
          label: source.label,
          section: source.sectionTitle,
          document: source.documentTitle,
          effectivePolicy: source.effectivePolicy,
          similarity: source.similarity,
        })),
      });
    }

    const meanReciprocalRank =
      results.reduce((total, result) => total + result.reciprocalRank, 0) /
      results.length;
    const hitRateAtK =
      results.filter((result) => result.hitAtK).length / results.length;

    console.log(
      JSON.stringify(
        {
          k,
          caseCount: results.length,
          hitRateAtK,
          meanReciprocalRank,
          cases: results,
        },
        null,
        2,
      ),
    );
  } finally {
    await app.close();
  }
}

void runRagRetrievalEvaluation().catch((error: unknown) => {
  console.error('RAG answer evaluation failed:', error);
  process.exitCode = 1;
});
