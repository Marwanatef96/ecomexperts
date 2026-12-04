import wyzeCamV4Img from '../assets/images/wyze-cam-v4.png';
import wyzeCamV4WhiteImg from '../assets/images/wyze-cam-v4-white.png';
import wyzeCamV4GreyImg from '../assets/images/wyze-cam-v4-grey.png';
import wyzeCamV4BlackImg from '../assets/images/wyze-cam-v4-black.png';

import wyzeCamPanV3Img from '../assets/images/wyze-cam-pan-v3.png';
import wyzeCamPanV3WhiteImg from '../assets/images/wyze-cam-pan-v3-white.png';
import wyzeCamPanV3BlackImg from '../assets/images/wyze-cam-pan-v3-black.png';

import wyzeCamFloodlightV2Img from '../assets/images/wyze-cam-floodlight-v2.png';
import wyzeCamFloodlightV2WhiteImg from '../assets/images/wyze-cam-floodlight-v2-white.png';
import wyzeCamFloodlightV2BlackImg from '../assets/images/wyze-cam-floodlight-v2-black.png';

import wyzeDuoCamDoorbellImg from '../assets/images/wyze-duo-cam-doorbell.png';

import wyzeBatteryCamProWhiteImg from '../assets/images/wyze-battery-cam-pro-white.png';
import wyzeBatteryCamProBlackImg from '../assets/images/wyze-battery-cam-pro-black.png';

import wyzeSenseMotionSensorImg from '../assets/images/wyze-sense-motion-sensor.png';
import wyzeSenseHubImg from '../assets/images/wyze-sense-hub.png';
import wyzeMicroSd256GbImg from '../assets/images/wyze-microsd-256gb.png';
import satisfactionBadgeImg from '../assets/images/satisfaction-badge.png';

import stepCamerasSvg from '../assets/icons/step-cameras.svg';
import stepPlanSvg from '../assets/icons/step-plan.svg';
import stepSensorsSvg from '../assets/icons/step-sensors.svg';
import stepProtectionSvg from '../assets/icons/step-protection.svg';
import caretUpSvg from '../assets/icons/caret-up.svg';
import caretDownSvg from '../assets/icons/caret-down.svg';
import minusDarkSvg from '../assets/icons/minus-dark.svg';
import addDarkSvg from '../assets/icons/add-dark.svg';
import minusMutedSvg from '../assets/icons/minus-muted.svg';
import addMutedSvg from '../assets/icons/add-muted.svg';
import camUnlimitedShieldSvg from '../assets/icons/cam-unlimited-shield.svg';
import deliveryTruckSvg from '../assets/icons/delivery-truck.svg';

export const ASSET_MAP: Record<string, string> = {
  'wyze-cam-v4': wyzeCamV4Img,
  'wyze-cam-v4-white': wyzeCamV4WhiteImg,
  'wyze-cam-v4-grey': wyzeCamV4GreyImg,
  'wyze-cam-v4-black': wyzeCamV4BlackImg,
  'wyze-cam-pan-v3': wyzeCamPanV3Img,
  'wyze-cam-pan-v3-white': wyzeCamPanV3WhiteImg,
  'wyze-cam-pan-v3-black': wyzeCamPanV3BlackImg,
  'wyze-cam-floodlight-v2': wyzeCamFloodlightV2Img,
  'wyze-cam-floodlight-v2-white': wyzeCamFloodlightV2WhiteImg,
  'wyze-cam-floodlight-v2-black': wyzeCamFloodlightV2BlackImg,
  'wyze-duo-cam-doorbell': wyzeDuoCamDoorbellImg,
  'wyze-battery-cam-pro-white': wyzeBatteryCamProWhiteImg,
  'wyze-battery-cam-pro-black': wyzeBatteryCamProBlackImg,
  'wyze-sense-motion-sensor': wyzeSenseMotionSensorImg,
  'wyze-sense-hub': wyzeSenseHubImg,
  'wyze-microsd-256gb': wyzeMicroSd256GbImg,
  'satisfaction-badge': satisfactionBadgeImg,
  'step-cameras': stepCamerasSvg,
  'step-plan': stepPlanSvg,
  'step-sensors': stepSensorsSvg,
  'step-protection': stepProtectionSvg,
  'caret-up': caretUpSvg,
  'caret-down': caretDownSvg,
  'minus-dark': minusDarkSvg,
  'add-dark': addDarkSvg,
  'minus-muted': minusMutedSvg,
  'add-muted': addMutedSvg,
  'cam-unlimited-shield': camUnlimitedShieldSvg,
  'delivery-truck': deliveryTruckSvg,
};

export function getAssetSrc(key: string): string {
  return ASSET_MAP[key] ?? '';
}
