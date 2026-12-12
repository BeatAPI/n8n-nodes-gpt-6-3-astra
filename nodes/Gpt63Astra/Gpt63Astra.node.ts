import { NodeOperationError } from 'n8n-workflow';
import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeType, INodeTypeDescription } from 'n8n-workflow';

export class Gpt63Astra implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'GPT-6.3 Astra', name: 'gpt63Astra', group: ['transform'], version: 1,
    description: 'Review text, shot briefs and video on BeatAPI',
    defaults: { name: 'GPT-6.3 Astra' },
    inputs: ['main'], outputs: ['main'],
    credentials: [{ name: 'beatApiApi', required: true }],
    properties: [
      { displayName: 'Operation', name: 'operation', type: 'options', default: 'responses', noDataExpression: true,
        options: [
          { name: 'Responses', value: 'responses', action: 'Create a response' },
          { name: 'Chat Completions', value: 'chat', action: 'Create a chat completion' },
          { name: 'Persistent Mode Checkpoint Step', value: 'checkpoint', action: 'Revise a shot brief' },
          { name: 'Multimodal Audio/Video Audit', value: 'audit', action: 'Review a clip and its soundtrack' }
        ] },
      { displayName: 'Prompt', name: 'prompt', type: 'string', typeOptions: { rows: 4 }, default: '', required: true },
      { displayName: 'Previous Draft', name: 'draft', type: 'string', default: '', displayOptions: { show: { operation: ['checkpoint'] } } },
      { displayName: 'Video File ID', name: 'fileId', type: 'string', default: '', required: true, displayOptions: { show: { operation: ['audit'] } } },
      { displayName: 'Separate WAV Audio (Base64)', name: 'wav', type: 'string', default: '', displayOptions: { show: { operation: ['audit'] } } }
    ]
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const output: INodeExecutionData[] = [];
    for (const [index] of this.getInputData().entries()) {
      try {
        const op = String(this.getNodeParameter('operation', index));
        const prompt = String(this.getNodeParameter('prompt', index));
        const body: IDataObject = { model: 'gpt-6.3-astra', max_output_tokens: 2000, input: prompt };
        if (op === 'chat') {
          delete body.input;
          delete body.max_output_tokens;
          body.max_completion_tokens = 2000;
          body.messages = [{ role: 'user', content: prompt }];
        } else if (op === 'checkpoint') {
          body.instructions = 'Revise the draft against the criteria. Return JSON with draft, done (boolean) and evidence.';
          body.input = JSON.stringify({ criteria: prompt, draft: this.getNodeParameter('draft', index) });
          body.text = { format: { type: 'json_object' } };
        } else if (op === 'audit') {
          const content: IDataObject[] = [{ type: 'input_text', text: prompt },
            { type: 'input_video_reference', execution: 'server', file_id: String(this.getNodeParameter('fileId', index)) }];
          const wav = String(this.getNodeParameter('wav', index));
          if (wav) content.push({ type: 'input_audio', audio_url: 'data:audio/wav;base64,' + wav });
          body.tools = [{ type: 'video_read', execution: 'server' }];
          body.input = [{ role: 'user', content }];
        }
        const path = op === 'chat' ? '/chat/completions' : '/responses';
        const json = await this.helpers.httpRequestWithAuthentication.call(this, 'beatApiApi', {
          method: 'POST', url: 'https://api.beatapi.io/v1' + path, body, json: true, timeout: 120000
        });
        output.push({ json, pairedItem: { item: index } });
      } catch (cause) {
        if (!this.continueOnFail()) throw new NodeOperationError(this.getNode(), cause as Error, { itemIndex: index });
        output.push({ json: { error: (cause as Error).message }, pairedItem: { item: index } });
      }
    }
    return [output];
  }
}
