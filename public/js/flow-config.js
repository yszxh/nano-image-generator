const FlowConfig = {
  image: {
    defaultRatio: 'landscape',
    defaultVersion: 'gemini-3.1-flash-preview',
    ratios: {
      portrait: { label: 'Portrait', sublabel: '9:16' },
      landscape: { label: 'Landscape', sublabel: '16:9' },
      square: { label: 'Square', sublabel: '1:1' },
      'four-three': { label: '4:3', sublabel: '4:3' },
      'three-four': { label: '3:4', sublabel: '3:4' }
    },
    versions: {
      // Keep the existing version ID to preserve saved browser preferences.
      'gemini-3.1-flash-preview': {
        label: 'Gemini Nano Banana 2',
        hint: 'Gemini image model with arbitrary ratio support',
        prefix: 'gemini-3.1-flash-image',
        suffix: '',
        exactModel: true,
        supportedRatios: ['portrait', 'landscape', 'square', 'four-three', 'three-four']
      },
      'gemini-nano-banana-2.1': {
        label: 'gemini-nano-banana-2.1',
        hint: 'Gemini image model with arbitrary ratio support',
        prefix: 'gemini-nano-banana-2.1',
        suffix: '',
        exactModel: true,
        supportedRatios: ['portrait', 'landscape', 'square', 'four-three', 'three-four']
      },
      'gemini-nano-banana-3': {
        label: 'gemini-nano-banana-3',
        hint: 'Gemini image model with arbitrary ratio support',
        prefix: 'gemini-nano-banana-3',
        suffix: '',
        exactModel: true,
        supportedRatios: ['portrait', 'landscape', 'square', 'four-three', 'three-four']
      },
      'gpt-image-2': {
        label: 'gpt-image-2',
        hint: 'OpenAI image API model',
        prefix: 'gpt-image-2',
        suffix: '',
        exactModel: true,
        supportedRatios: ['portrait', 'landscape', 'square', 'four-three', 'three-four']
      },
      'gpt-image-2.5': {
        label: 'gpt-image-2.5',
        hint: 'OpenAI image API model',
        prefix: 'gpt-image-2.5',
        suffix: '',
        exactModel: true,
        supportedRatios: ['portrait', 'landscape', 'square', 'four-three', 'three-four']
      },
      'gpt-image-2.6': {
        label: 'gpt-image-2.6',
        hint: 'OpenAI image API model',
        prefix: 'gpt-image-2.6',
        suffix: '',
        exactModel: true,
        supportedRatios: ['portrait', 'landscape', 'square', 'four-three', 'three-four']
      }
    }
  },

  video: {
    defaultRatio: 'landscape',
    defaultTextModel: 'minimax-h3',
    defaultFrameModel: 'minimax-h3',
    defaultReferenceModel: 'minimax-h3',
    textModels: {
      'minimax-h3': {
        label: 'Minimax H3',
        hint: 'OpenAPI-compatible text-to-video generation',
        models: {
          landscape: 'minimax-h3',
          portrait: 'minimax-h3'
        }
      }
    },
    frameModels: {
      'minimax-h3': {
        label: 'Minimax H3',
        hint: 'OpenAPI-compatible image-to-video generation',
        models: {
          landscape: 'minimax-h3',
          portrait: 'minimax-h3'
        }
      }
    },
    referenceModels: {
      'minimax-h3': {
        label: 'Minimax H3',
        hint: 'OpenAPI-compatible reference-image video generation',
        models: {
          landscape: 'minimax-h3',
          portrait: 'minimax-h3'
        }
      }
    }
  },

  buildImageModel(versionId, ratio) {
    const version = this.image.versions[versionId] || this.image.versions[this.image.defaultVersion];
    if (version.exactModel) {
      return version.prefix;
    }
    const finalRatio = version.supportedRatios.includes(ratio) ? ratio : version.supportedRatios[0];
    return `${version.prefix}-${finalRatio}${version.suffix}`;
  },

  getVideoModel(group, modelId, ratio) {
    const collection = this.video[group];
    const fallbackId = group === 'textModels'
      ? this.video.defaultTextModel
      : group === 'frameModels'
        ? this.video.defaultFrameModel
        : this.video.defaultReferenceModel;
    const config = collection[modelId] || collection[fallbackId];
    return config.models[ratio] || config.models.landscape;
  }
};

window.FlowConfig = FlowConfig;
