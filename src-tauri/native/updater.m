#import <Cocoa/Cocoa.h>
#import <Sparkle/Sparkle.h>
#import <Security/Security.h>

// The standard controller always targets NSBundle.mainBundle. No caller can
// supply an alternate application, executable, script, or destination path.
@interface BrixUpdateDelegate : NSObject <SPUUpdaterDelegate>
@end
@implementation BrixUpdateDelegate
#ifdef BRIX_NATIVE_TEST
- (void)updater:(SPUUpdater *)instance didFindValidUpdate:(SUAppcastItem *)item {
    if(getenv("BRIX_OFFICE_UPDATE_PROBE"))fprintf(stderr,"OFFICE_UPDATE_FOUND %s\n",item.versionString.UTF8String);
}
- (void)updater:(SPUUpdater *)instance didDownloadUpdate:(SUAppcastItem *)item {
    if(getenv("BRIX_OFFICE_UPDATE_PROBE"))fprintf(stderr,"OFFICE_UPDATE_DOWNLOADED %s\n",item.versionString.UTF8String);
}
- (BOOL)updater:(SPUUpdater *)instance willInstallUpdateOnQuit:(SUAppcastItem *)item immediateInstallationBlock:(void (^)(void))install {
    if(!getenv("BRIX_OFFICE_UPDATE_PROBE"))return NO;
    fprintf(stderr,"OFFICE_UPDATE_VERIFIED_AND_STAGED %s\n",item.versionString.UTF8String);
    dispatch_async(dispatch_get_main_queue(),install);return YES;
}
- (void)updater:(SPUUpdater *)instance didAbortWithError:(NSError *)error {
    if(getenv("BRIX_OFFICE_UPDATE_PROBE"))fprintf(stderr,"OFFICE_UPDATE_ERROR %s\n",error.description.UTF8String);
}
#endif

- (NSString *)feedURLStringForUpdater:(SPUUpdater *)updater {
    (void)updater;
#if defined(__arm64__)
    return @"https://brix-office-updates.devfox.workers.dev/appcast.xml?arch=aarch64";
#else
    return @"https://brix-office-updates.devfox.workers.dev/appcast.xml?arch=x86_64";
#endif
}
@end

static SPUUpdater *updater;
static BrixUpdateDelegate *delegate;

int brix_updater_start(void) {
    NSCAssert([NSThread isMainThread], @"Updater requires the main thread");
    if (updater != nil) return 1;
    // Ad-hoc signatures have no Team ID. Hardened Runtime correctly refuses
    // their external framework; keep browsing available and never disable
    // library validation to work around missing distribution credentials.
    SecCodeRef code = NULL;
    CFDictionaryRef information = NULL;
    if (SecCodeCopySelf(kSecCSDefaultFlags, &code) != errSecSuccess) return 0;
    OSStatus status = SecCodeCopySigningInformation(code, kSecCSSigningInformation, &information);
    CFRelease(code);
    NSDictionary *signing = CFBridgingRelease(information);
    if (status != errSecSuccess || signing[(__bridge NSString *)kSecCodeInfoTeamIdentifier] == nil) return 0;
    NSString *path = [[NSBundle mainBundle].privateFrameworksPath stringByAppendingPathComponent:@"Sparkle.framework"];
    NSError *error = nil;
    if (![[NSBundle bundleWithPath:path] loadAndReturnError:&error]) {
        NSLog(@"Brix update framework unavailable: %@", error.localizedDescription);
        return 0;
    }
    Class updaterClass = NSClassFromString(@"SPUUpdater");
    Class driverClass = NSClassFromString(@"SPUStandardUserDriver");
    if (updaterClass == Nil || driverClass == Nil) return 0;

    NSBundle *host = NSBundle.mainBundle;
    SPUStandardUserDriver *driver = [[driverClass alloc] initWithHostBundle:host delegate:nil];
    delegate = [BrixUpdateDelegate new];
    SPUUpdater *candidate = [[updaterClass alloc] initWithHostBundle:host applicationBundle:host userDriver:driver delegate:delegate];
    if (![candidate startUpdater:&error]) {
        NSLog(@"Brix updater could not start: %@", error.localizedDescription);
        return 0;
    }
    updater = candidate;
#ifdef BRIX_NATIVE_TEST
    if(getenv("BRIX_OFFICE_UPDATE_PROBE")){
        updater.automaticallyChecksForUpdates=YES;updater.automaticallyDownloadsUpdates=YES;
        [updater checkForUpdatesInBackground];
    }
#endif
    return 1;
}

int brix_updater_check(void) {
    NSCAssert([NSThread isMainThread], @"Updater requires the main thread");
    if (!updater.canCheckForUpdates) return 0;
    [updater checkForUpdates];
    return 1;
}

// Cocoa coordinates safe replacement of a user-selected file without granting
// the application write access to its parent directory.
int brix_write_document(const char *path, const unsigned char *bytes, size_t length, char *message, size_t capacity) {
    @autoreleasepool {
        NSString *name = [[NSString alloc] initWithUTF8String:path];
        if (name == nil) return 0;
        NSURL *url = [NSURL fileURLWithPath:name];
        NSData *data = [NSData dataWithBytesNoCopy:(void *)bytes length:length freeWhenDone:NO];
        __block NSError *writeError = nil;
        NSError *coordinateError = nil;
        __block BOOL saved = NO;
        NSFileCoordinator *coordinator = [[NSFileCoordinator alloc] initWithFilePresenter:nil];
        [coordinator coordinateWritingItemAtURL:url options:NSFileCoordinatorWritingForReplacing error:&coordinateError byAccessor:^(NSURL *target) {
            saved = [data writeToURL:target options:NSDataWritingAtomic error:&writeError];
        }];
        if (!saved && message != NULL && capacity > 0) {
            NSString *detail = (writeError ?: coordinateError).localizedDescription ?: @"Dosya kaydedilemedi.";
            snprintf(message, capacity, "%s", detail.UTF8String);
        }
        return saved ? 1 : 0;
    }
}

#ifdef BRIX_NATIVE_TEST
#import <WebKit/WebKit.h>
// Used only by the debug app to record its own rendered view for verification.
void brix_debug_snapshot(void *pointer) {
    id view=(__bridge id)pointer;
    [view takeSnapshotWithConfiguration:nil completionHandler:^(NSImage *image,NSError *error) {
        if(error||image==nil){NSLog(@"Office snapshot failed: %@",error);return;}
        NSBitmapImageRep *rep=[NSBitmapImageRep imageRepWithData:image.TIFFRepresentation];
        NSString *path=[NSTemporaryDirectory() stringByAppendingPathComponent:@"BrixOffice-native.png"];
        NSError *failure=nil;
        BOOL saved=[[rep representationUsingType:NSBitmapImageFileTypePNG properties:@{}] writeToFile:path options:NSDataWritingAtomic error:&failure];
        if(saved){
            fprintf(stderr,"OFFICE_NATIVE_SNAPSHOT %s\n",path.UTF8String);
            if(getenv("BRIX_OFFICE_NATIVE_SMOKE")!=NULL){
                NSData *png=[rep representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
                fprintf(stdout,"OFFICE_NATIVE_IMAGE %s\n",[png base64EncodedStringWithOptions:0].UTF8String);fflush(stdout);
            }
        }
        else NSLog(@"Office snapshot write failed: %@",failure);
    }];
}

#endif
