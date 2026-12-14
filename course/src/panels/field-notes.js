// One plain sentence for every field of the eight event types the companion harness emits,
// shown beside the field in the inspector. True of this harness and the trace schema, with no
// vendor named. Keys are the top-level field names; seq and type are shown without a note.

export const FIELD_NOTES = {
  'run.start': {
    system_tokens: 'Size of the system prompt the window starts with, an estimate at four characters per token.',
    tools_tokens: 'Size of the tool definitions sent with every request, an estimate at four characters per token.',
    capacity: 'The context window size this run was given, which for these hand-written runs is set in the fixture.',
    origin: 'Where the model\'s replies come from: written by hand, recorded from a real model, or live.',
  },
  'user.message': {
    text: 'What you asked, exactly as the harness received it.',
    tokens: 'Size of your message, an estimate at four characters per token.',
  },
  'model.request': {
    tokens_in: 'Size of everything sent in this request, messages and tool definitions together, an estimate at four characters per token.',
    cached_tokens: 'How many input tokens a provider says it read from a prompt cache, always 0 here because this course\'s scripted provider has no cache.',
    messages: 'The whole conversation so far, oldest first, which the harness sends again on every request.',
    tools: 'The tool definitions, each a name, a description and its parameters, that the model may ask the harness to run.',
  },
  'model.response': {
    stop: 'Why the model stopped: it finished, it asked for a tool, it ran out of output tokens, or it refused.',
    text: 'The words of the reply, which can be empty when the model only asks for a tool.',
    tool_calls: 'The tools the model asks for, each with an id, a name and arguments, which the harness runs because the model cannot.',
    tokens_out: 'Size of the reply, an estimate at four characters per token.',
  },
  'tool.call': {
    id: 'The id the model gave this call, so that its result can be matched to it.',
    name: 'Which tool the harness runs.',
    args: 'The arguments the model chose, passed to the tool as they are.',
  },
  'tool.result': {
    id: 'The id of the tool call this result answers.',
    ok: 'False when the tool failed, in which case the error text goes back to the model as the result.',
    output: 'What the tool returned, or its error message, as the text the model will read.',
    tokens: 'Size of the output, an estimate at four characters per token.',
  },
  'assistant.deliver': {
    text: 'The final answer the harness hands back to you.',
  },
  'run.end': {
    reason: 'Why the loop stopped: the model answered, the turn limit was reached, the output ran out, the model refused, an error, or the reply asked for a tool call this stage does not run.',
    turns: 'How many times the harness called the model in this run.',
  },
};
