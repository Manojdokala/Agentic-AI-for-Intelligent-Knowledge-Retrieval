import json
import logging
from typing import List
from ..models import CritiqueResult, ClaimEvaluation
from ..config import MODEL_CRITIC
from ..llm_client import generate_text
from ..utils import load_prompt

logger = logging.getLogger(__name__)

class Critic:
    def critique(self, question: str, answer: str, context_ids: List[str], mode: str) -> CritiqueResult:
        """
        Critiques the answer against the context.
        """
        logger.info("Critiquing answer...")
        
        critique_prompt_tmpl = load_prompt("self_critique.txt")
        critique_prompt = critique_prompt_tmpl.format(
            mode=mode,
            question=question,
            chunk_ids=", ".join(context_ids),
            candidate_answer=answer
        )
        
        # Use DeepSeek R1 (MODEL_CRITIC) for high-reasoning critique
        critique_raw = generate_text(critique_prompt, mode=mode, model=MODEL_CRITIC)
        
        try:
            critique_raw_clean = critique_raw.replace("```json", "").replace("```", "").strip()
            critique_data = json.loads(critique_raw_clean)
            
            return CritiqueResult(
                claims=[ClaimEvaluation(**c) for c in critique_data.get("claims", [])],
                missing_points=critique_data.get("missing_points", []),
                verdict=critique_data.get("verdict", "NEEDS_REVISION")
            )
        except Exception as e:
            logger.error(f"Critique parsing failed: {e}")
            # Fallback
            return CritiqueResult(claims=[], missing_points=[], verdict="ERROR")
