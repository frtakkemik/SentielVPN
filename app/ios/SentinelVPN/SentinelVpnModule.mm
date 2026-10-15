#import "SentinelVpnModule.h"

#import <UIKit/UIKit.h>
#import "SentinelVPN-Swift.h"

using namespace facebook::react;

@implementation SentinelVpnModule

RCT_EXPORT_MODULE(SentinelVpn)

- (instancetype)init
{
  if (self = [super init]) {
    __weak SentinelVpnModule *weakSelf = self;
    SentinelVpnManager.shared.onStatus = ^(NSDictionary<NSString *, id> *status) {
      [weakSelf emitOnStatusChanged:status];
    };
  }
  return self;
}

- (void)invalidate
{
  SentinelVpnManager.shared.onStatus = nil;
}

- (std::shared_ptr<TurboModule>)getTurboModule:(const ObjCTurboModule::InitParams &)params
{
  return std::make_shared<NativeSentinelVpnSpecJSI>(params);
}

/// Adapts the Swift (result, errorCode) completion to a JS promise. The reject
/// message is the code itself — native error text never reaches JS.
static void (^Settle(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject))(id, NSString *)
{
  return ^(id result, NSString *errorCode) {
    if (errorCode != nil) {
      reject(errorCode, errorCode, nil);
    } else {
      resolve(result);
    }
  };
}

- (void)getStatus:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  resolve([SentinelVpnManager.shared status]);
}

- (void)listProfiles:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [SentinelVpnManager.shared listProfiles:Settle(resolve, reject)];
}

- (void)createDraftProfile:(NSString *)name resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [SentinelVpnManager.shared createDraftProfile:name done:Settle(resolve, reject)];
}

- (void)completeProfile:(NSString *)id
       provisioningJson:(NSString *)provisioningJson
                resolve:(RCTPromiseResolveBlock)resolve
                 reject:(RCTPromiseRejectBlock)reject
{
  [SentinelVpnManager.shared completeProfile:id json:provisioningJson done:Settle(resolve, reject)];
}

- (void)enrollWithInvite:(NSString *)inviteJson
                    name:(NSString *)name
                 resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject
{
  [SentinelVpnManager.shared enrollWithInvite:inviteJson name:name done:Settle(resolve, reject)];
}

- (void)selectProfile:(NSString *)id resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [SentinelVpnManager.shared selectProfile:id done:Settle(resolve, reject)];
}

- (void)deleteProfile:(NSString *)id resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [SentinelVpnManager.shared deleteProfile:id done:Settle(resolve, reject)];
}

- (void)requestPermission:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [SentinelVpnManager.shared requestPermission:Settle(resolve, reject)];
}

- (void)connect:(NSString *)profileId resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [SentinelVpnManager.shared connect:profileId done:Settle(resolve, reject)];
}

- (void)disconnect:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [SentinelVpnManager.shared disconnect:Settle(resolve, reject)];
}

- (void)getDiagnostics:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [SentinelVpnManager.shared diagnostics:Settle(resolve, reject)];
}

- (void)runTunnelProbe:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [SentinelVpnManager.shared probe:Settle(resolve, reject)];
}

- (void)openSystemVpnSettings
{
  // iOS offers no public deep link to VPN settings; opening the app's settings page is the closest.
  dispatch_async(dispatch_get_main_queue(), ^{
    [[UIApplication sharedApplication] openURL:[NSURL URLWithString:UIApplicationOpenSettingsURLString]
                                       options:@{}
                             completionHandler:nil];
  });
}

- (void)copyPublicKey:(NSString *)profileId resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [SentinelVpnManager.shared copyPublicKey:profileId done:Settle(resolve, reject)];
}

- (void)getNetworkReport:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [SentinelVpnManager.shared networkReport:Settle(resolve, reject)];
}

- (void)setTransportMode:(NSString *)profileId mode:(NSString *)mode resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [SentinelVpnManager.shared setTransportMode:profileId mode:mode done:Settle(resolve, reject)];
}

- (void)scanQrCode:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [SentinelVpnManager.shared scanQr:Settle(resolve, reject)];
}

- (void)getPrivacyAccepted:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  resolve(@([SentinelVpnManager.shared privacyAccepted]));
}

- (void)setPrivacyAccepted:(BOOL)accepted resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [SentinelVpnManager.shared setPrivacyAccepted:accepted];
  resolve(nil);
}

@end
