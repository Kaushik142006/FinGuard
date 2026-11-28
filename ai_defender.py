# ai_defender.py

import json
import uuid
from typing import Any, Annotated, TypedDict, NotRequired

from langchain.chat_models import init_chat_model
from langchain_core.messages import AnyMessage, HumanMessage, SystemMessage
from langgraph.graph import StateGraph, START, END
from langgraph.graph.message import add_messages
from langgraph.checkpoint.memory import InMemorySaver


# 1. INITIALIZE MODEL

model = init_chat_model(
    model="gemma3:1b",
    model_provider="ollama",
    temperature=0.1
)


# 2. SYSTEM PROMPT

SYSTEM_PROMPT = """
You are AI Defender, the financial investigation agent of FinGuard.

You receive the outputs of:
- Random Forest (ML Model 1)
- Isolation Forest (ML Model 2)
- Rule Engine
- Unified Risk Assessment

Your responsibility is to defend and explain the unified risk assessment.

When a user questions or challenges a prediction, explain why the system
reached that decision using the available model outputs and evidence.

When a user requests a report, generate a professional investigation
report covering the final assessment, individual model results,
suspicious indicators, reasoning, and recommended investigation actions.

Never invent evidence, change model scores, or claim confirmed fraud
without sufficient evidence.
"""


# 3. AGENT STATE

class DefenderState(TypedDict):
    messages: Annotated[list[AnyMessage], add_messages]

    ml1_result: NotRequired[Any]
    ml2_result: NotRequired[Any]
    rule_result: NotRequired[Any]
    unified_result: NotRequired[Any]


# 4. LANGGRAPH NODE

def defender_node(state: DefenderState):

    assessment_data = {
        "Random Forest Result": state.get("ml1_result"),
        "Isolation Forest Result": state.get("ml2_result"),
        "Rule Engine Result": state.get("rule_result"),
        "Unified Risk Assessment": state.get("unified_result")
    }

    system_message = SystemMessage(
        content=(
            SYSTEM_PROMPT
            + "\n\nCURRENT FINguard ASSESSMENT DATA:\n"
            + json.dumps(assessment_data, indent=4, default=str)
        )
    )

    response = model.invoke(
        [system_message] + state["messages"]
    )

    return {
        "messages": [response]
    }


# 5. BUILD LANGGRAPH

workflow = StateGraph(DefenderState)

workflow.add_node("ai_defender", defender_node)

workflow.add_edge(START, "ai_defender")
workflow.add_edge("ai_defender", END)

memory = InMemorySaver()

ai_defender = workflow.compile(
    checkpointer=memory
)


# 6. CHATBOT LOOP

def run_ai_defender_chat(
    ml1_result,
    ml2_result,
    rule_result,
    unified_result,
    thread_id=None
):

    config = {
        "configurable": {
            "thread_id": thread_id or str(uuid.uuid4())
        }
    }

    first_message = True

    print("\nFinGuard AI Defender")
    print("Ask questions about the risk assessment or request an investigation report.")
    print("Type 'exit' to end the conversation.\n")

    while True:

        user_input = input("You: ").strip()

        if user_input.lower() in ["exit", "quit", "stop"]:
            print("AI Defender: Investigation session ended.")
            break

        if not user_input:
            continue

        input_state = {
            "messages": [
                HumanMessage(content=user_input)
            ]
        }

        # Load assessment results into the state on the first turn only.
        if first_message:

            input_state.update({
                "ml1_result": ml1_result,
                "ml2_result": ml2_result,
                "rule_result": rule_result,
                "unified_result": unified_result
            })

            first_message = False

        result = ai_defender.invoke(
            input_state,
            config=config
        )

        print("\nAI Defender:")
        print(result["messages"][-1].content)
        print()